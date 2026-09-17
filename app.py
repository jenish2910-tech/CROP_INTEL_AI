import platform
platform.machine = lambda: 'AMD64'
from flask import Flask, request, jsonify, send_from_directory, g, render_template
import google.generativeai as genai
import traceback
import os
import re
import hashlib
import json
from flask_cors import CORS
from dotenv import load_dotenv
import logging
from marshmallow import ValidationError
from backend.utils.validation import validate_input, sanitize_input
from backend.extensions import socketio, db, migrate, mail, limiter, babel, get_locale
from backend.api.v1.files import files_bp
from backend.api.ingestion import ingestion_bp
from backend.middleware.audit import AuditMiddleware
from services.crop_recommendation.routes import crop_bp
# from disease_prediction.routes import disease_bp
from services.spatial_analytics.routes import spatial_bp
from backend.extensions.cache import cache
from backend.monitoring.routes import health_bp
from backend.api import register_api
from backend.api.v1.model_versioning import model_versioning_bp
from backend.config import config
from backend.schemas.loan_schema import LoanRequestSchema
from backend.celery_app import celery_app, make_celery
from backend.tasks import predict_crop_task, process_loan_task
import backend.sockets.task_events  # Register socket event handlers
import backend.sockets.supply_events # Register supply chain events
from auth_utils import token_required, roles_required
import backend.sockets.forum_events # Register forum socket events
import backend.sockets.knowledge_events # Register knowledge exchange events
import backend.sockets.alert_socket # Register centralized alert socket events
import backend.sockets.crisis_events # Register crisis monitoring events
from backend.utils.i18n import t
from backend.auth import auth_bp as legacy_auth_bp
from backend.docs.swagger import swagger_bp
from backend.database.mongo import mongo_manager
from backend.api.v1.mongo_routes import mongo_bp

try:
    from routes.irrigation_routes import irrigation_bp
except ImportError:
    irrigation_bp = None

try:
    from rotation_routes import rotation_bp
except ImportError:
    rotation_bp = None

recommend_fertilizer = None  # agri_utils removed



# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)




# Load environment variables
load_dotenv(override=True)

app = Flask(__name__, template_folder='frontend/pages', static_folder='frontend', static_url_path='/static')

# Load Configuration
env_name = os.getenv('FLASK_ENV', 'default')
app.config.from_object(config[env_name])

# Set upload folder
app.config['UPLOAD_FOLDER'] = os.path.join(os.getcwd(), 'uploads')

# Initialize extensions
db.init_app(app)
migrate.init_app(app, db)
mail.init_app(app)
limiter.init_app(app)
mongo_manager.init_app(app)


# Initialize Celery with app context
celery = make_celery(app)

# Initialize Audit Middleware
audit_mw = AuditMiddleware(app)

# Import models after db initialization
from backend.models import User

CORS(app, resources={r"/*": {"origins": "*"}})

from backend.api.v1.yield_prediction import yield_bp
app.register_blueprint(crop_bp, url_prefix='/crop')
app.register_blueprint(yield_bp, url_prefix='/yield')
# app.register_blueprint(disease_bp)
app.register_blueprint(health_bp)
app.register_blueprint(files_bp)
app.register_blueprint(spatial_bp)
app.register_blueprint(ingestion_bp, url_prefix='/api/v1')
app.register_blueprint(model_versioning_bp)
if irrigation_bp:
    app.register_blueprint(irrigation_bp)
if rotation_bp:
    app.register_blueprint(rotation_bp)
app.register_blueprint(legacy_auth_bp)
app.register_blueprint(swagger_bp)
app.register_blueprint(mongo_bp)

# Register API v1 (including loan, weather, schemes, etc.)
register_api(app)

# Initialize SocketIO with app
socketio.init_app(app)

# Initialize Cache with app
try:
    cache.init_app(app)
except Exception as e:
    app.config['CACHE_TYPE'] = 'SimpleCache'
    cache.init_app(app)


# Initialize Babel with app
babel.init_app(app, locale_selector=get_locale)





# Initialize Marshmallow Schemas
loan_schema = LoanRequestSchema()

with app.app_context():
    db.create_all()

# Initialize Gemini API
try:
    if hasattr(genai, 'configure'):
        genai.configure(api_key=app.config.get('GEMINI_API_KEY', ''))
        model = genai.GenerativeModel(app.config.get('GEMINI_MODEL_ID', 'gemini-1.5-flash'))
except Exception as e:
    logger.warning(f"Gemini API initialization skipped/failed: {e}")



"""Secure endpoint to provide Firebase configuration to client"""
@app.route('/api/firebase-config')
@limiter.limit("10 per minute")
def get_firebase_config():
    try:
        return jsonify({
            'apiKey': app.config['FIREBASE_API_KEY'],
            'authDomain': app.config['FIREBASE_AUTH_DOMAIN'],
            'projectId': app.config['FIREBASE_PROJECT_ID'],
            'storageBucket': app.config['FIREBASE_STORAGE_BUCKET'],
            'messagingSenderId': app.config['FIREBASE_MESSAGING_SENDER_ID'],
            'appId': app.config['FIREBASE_APP_ID'],
            'measurementId': app.config['FIREBASE_MEASUREMENT_ID']

        })
    except KeyError as e:
        return jsonify({
            "status": "error",
            "message":f"Missing environment variable: {str(e)}"
        }),500


# ==================== ASYNC TASK ENDPOINTS ====================

@app.route('/api/task/<task_id>', methods=['GET'])
@token_required
def get_task_status(task_id):
    """Check the status of an async task."""
    task = celery_app.AsyncResult(task_id)
    
    if task.state == 'PENDING':
        response = {
            'status': 'pending',
            'message': 'Task is waiting to be processed'
        }
    elif task.state == 'STARTED':
        response = {
            'status': 'processing',
            'message': 'Task is currently being processed'
        }
    elif task.state == 'SUCCESS':
        response = {
            'status': 'completed',
            'result': task.result
        }
    elif task.state == 'FAILURE':
        response = {
            'status': 'failed',
            'message': str(task.info)
        }
    else:
        response = {
            'status': task.state,
            'message': 'Unknown state'
        }
    
    return jsonify(response)


@app.route('/api/crop/predict-async', methods=['POST'])
@token_required
@roles_required('farmer', 'admin', 'consultant')
def predict_crop_async():
    """Submit crop prediction as async task."""
    try:
        data = request.get_json(force=True)
        
        required_fields = ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall']
        for field in required_fields:
            if field not in data:
                return jsonify({'status': 'error', 'message': f'Missing field: {field}'}), 400
        
        # Get current locale
        lang = get_locale()
        
        # Submit task to Celery
        user_id = data.get('user_id')
        task = predict_crop_task.delay(
            data['N'], data['P'], data['K'],
            data['temperature'], data['humidity'],
            data['ph'], data['rainfall'],
            user_id=user_id,
            lang=lang
        )
        
        return jsonify({
            'status': 'submitted',
            'task_id': task.id,
            'message': 'Task submitted successfully. Poll /api/task/<task_id> for results.'
        }), 202
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/recommend/fertilizer', methods=['POST'])
@token_required
@roles_required('farmer', 'admin', 'expert')
def recommend_fertilizer_endpoint():
    """Return fertilizer recommendation based on soil pH, crop and optional weather."""
    try:
        data = request.get_json(force=True)
        soil_ph = data.get('soil_ph')
        crop_type = data.get('crop_type')
        growth_stage = data.get('growth_stage')
        recent_weather = data.get('recent_weather')

        if soil_ph is None or not crop_type:
            return jsonify({'status': 'error', 'message': 'soil_ph and crop_type are required'}), 400

        rec = recommend_fertilizer(float(soil_ph), crop_type, growth_stage, recent_weather)
        return jsonify({'status': 'success', 'recommendation': rec}), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500


@app.route('/api/loan/process-async', methods=['POST'])
@token_required
@roles_required('farmer', 'admin')
def process_loan_async():
    """Submit loan processing as async task."""
    try:
        json_data = request.get_json(force=True)
        
        is_valid, validation_message = validate_input(json_data)
        if not is_valid:
            return jsonify({'status': 'error', 'message': validation_message}), 400
        
        # Sanitize input
        if isinstance(json_data, dict):
            for key, value in json_data.items():
                if isinstance(value, str):
                    json_data[key] = sanitize_input(value)
        
        # Get current locale
        lang = get_locale()
        
        # Submit task to Celery
        user_id = json_data.get('user_id')
        task = process_loan_task.delay(json_data, user_id=user_id, lang=lang)
        
        return jsonify({
            'status': 'submitted',
            'task_id': task.id,
            'message': 'Task submitted successfully. Poll /api/task/<task_id> for results.'
        }), 202
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500



@app.route('/process-loan', methods=['POST'])
@limiter.limit("5 per minute")
@token_required
@roles_required('farmer', 'admin')
def process_loan():
    try:
        json_data = request.get_json(force=True)
        
        # Validate and sanitize input using Marshmallow
        try:
            validated_data = loan_schema.load(json_data)
        except ValidationError as err:
            return jsonify({
                "status": "error",
                "message": err.messages
            }), 400
        
        # Sanitize any text fields in the JSON data
        if isinstance(json_data, dict):
            for key, value in json_data.items():
                if isinstance(value, str):
                    json_data[key] = sanitize_input(value)
        
        logger.info("Received loan processing request for type: %s", json_data.get('loan_type', 'unknown'))

        from backend.utils.i18n import get_locale, t, LOCALE_TO_NAME
        locale = get_locale()
        target_language = LOCALE_TO_NAME.get(locale, 'English')

        prompt = f"""
You are a financial loan eligibility advisor specializing in agricultural loans for farmers in India.

You will be given a JSON object that contains information about a farmer's loan application. The fields in this JSON will vary depending on the loan type (e.g., Crop Cultivation, Farm Equipment, Water Resources, Land Purchase).
You will focus only on loan schemes and eligibility criteria followed by:
1. Indian nationalized banks (e.g., SBI, Bank of Baroda)
2. Private sector Indian banks (e.g., ICICI, HDFC)
3. Regional Rural Banks (RRBs)
4. Cooperative Banks
5. NABARD & government schemes
Do not suggest generic or international financing options.

JSON Data = {json_data}

IMPORTANT: You must provide your entire response in {target_language}.

Your task is to:
1. Identify the loan type and understand which fields are important for assessing that particular loan.
2. Analyze the farmer's provided details and assess their loan eligibility.
3. Highlight areas of strength and areas where the farmer may face challenges.
4. If any critical data is missing from the JSON, point it out clearly.
5. Provide simple and actionable suggestions the farmer can follow to improve eligibility.
6. Suggest the government schemes or subsidies applicable to their loan type.
7. Ensure the tone is clear, supportive, and easy to understand for farmers.
8. Respond in a structured format with labeled sections (in {target_language}): Loan Type, Eligibility Status, Loan Range, Improvements, Schemes.
9. **IMPORTANT: Return your response in **Markdown format** with:
Headings for each section (Loan Type, Eligibility Status, Loan Range, Improvements, Schemes)
Bullet points ( - ) for lists.
Do not use "\\n" for newlines. Instead, structure properly.

Do not add assumptions that are not supported by the data provided.
"""

        # Create a cache key based on the prompt
        cache_key = f"gemini_loan_{hashlib.md5(prompt.encode()).hexdigest()}"
        cached_response = cache.get(cache_key)
        
        if cached_response:
            logger.info("Serving loan processing from cache")
            return jsonify({
                "status": "success",
                "message": "Loan processed successfully (cached)",
                "result": cached_response
            }), 200

        response = model.generate_content(prompt)
        reply = response.text

        
        if not response.candidates:
            return jsonify({
                "status": "error",
                "message": "No response generated from Gemini API"
          }), 500

        reply = response.candidates[0].content.parts[0].text
        
        # Cache the result for 24 hours (86400 seconds)
        cache.set(cache_key, reply, timeout=86400)
        
        return jsonify({
            "status": "success",
            "message": "Loan processed successfully",
            "result": reply
        }), 200

    except Exception:
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": "Failed to process loan request. Please try again later."
        }), 500


@app.route('/generate-loan-report', methods=['POST'])
def generate_loan_report_endpoint():
    """
    Generate and send loan report via email (async)
    Request body should contain:
    - farmer_data: Application data
    - assessment_result: AI assessment text
    - email: Farmer's email
    - name: Farmer's name (optional)
    - send_email: Boolean to control email sending (default: True)
    """
    try:
        data = request.get_json(force=True)
        
        # Validate required fields
        if not data.get('farmer_data'):
            return jsonify({
                "status": "error",
                "message": "farmer_data is required"
            }), 400
        
        if not data.get('assessment_result'):
            return jsonify({
                "status": "error",
                "message": "assessment_result is required"
            }), 400
        
        if not data.get('email'):
            return jsonify({
                "status": "error",
                "message": "email is required"
            }), 400
        
        farmer_data = data['farmer_data']
        assessment_result = data['assessment_result']
        farmer_email = data['email']
        farmer_name = data.get('name', farmer_data.get('name', 'Valued Farmer'))
        send_email = data.get('send_email', True)
        
        if send_email:
            # Trigger async task to generate and send report
            task = generate_and_send_report.delay(
                farmer_data=farmer_data,
                assessment_result=assessment_result,
                farmer_email=farmer_email,
                farmer_name=farmer_name
            )
            
            return jsonify({
                "status": "success",
                "message": f"Report generation started. Email will be sent to {farmer_email}",
                "task_id": task.id
            }), 202  # 202 Accepted - processing async
        else:
            # Generate PDF only (sync)
            try:
                pdf_path = generate_loan_report(farmer_data, assessment_result, farmer_email)
                return jsonify({
                    "status": "success",
                    "message": "Report generated successfully",
                    "pdf_path": pdf_path,
                    "download_url": f"/download-report/{os.path.basename(pdf_path)}"
                }), 200
            except Exception as e:
                return jsonify({
                    "status": "error",
                    "message": f"Failed to generate report: {str(e)}"
                }), 500
    
    except Exception as e:
        traceback.print_exc()
        return jsonify({
            "status": "error",
            "message": f"Failed to process report request: {str(e)}"
        }), 500


@app.route('/download-report/<filename>', methods=['GET'])
def download_report(filename):
    """Download generated PDF report"""
    try:
        reports_dir = 'reports'
        return send_from_directory(reports_dir, filename, as_attachment=True)
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": "Report not found"
        }), 404


@app.route('/task-status/<task_id>', methods=['GET'])
def get_task_status_public(task_id):
    """Check status of async task"""
    try:
        from backend.config.celery_config import celery_app
        task = celery_app.AsyncResult(task_id)
        
        if task.state == 'PENDING':
            response = {
                'status': 'pending',
                'message': 'Task is waiting to be processed'
            }
        elif task.state == 'STARTED':
            response = {
                'status': 'processing',
                'message': 'Task is being processed'
            }
        elif task.state == 'SUCCESS':
            response = {
                'status': 'completed',
                'message': 'Task completed successfully',
                'result': task.result
            }
        elif task.state == 'FAILURE':
            response = {
                'status': 'failed',
                'message': str(task.info)
            }
        else:
            response = {
                'status': task.state,
                'message': 'Task status unknown'
            }
        
        return jsonify(response), 200
    
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": f"Failed to get task status: {str(e)}"
        }), 500


def find_and_send(filename):
    target_name = os.path.basename(filename)
    role_map = {
        'farmer.html': 'index.html',
        'equipment.html': 'equipments.html',
        'grocery.html': 'marketplace.html',
        'expert.html': 'crop_advisory.html',
    }
    search_dirs = [
        os.path.join(app.root_path, 'frontend'),
        os.path.join(app.root_path, 'services')
    ]
    for search_dir in search_dirs:
        if os.path.exists(search_dir):
            for root, dirs, files in os.walk(search_dir):
                if target_name in files:
                    return send_from_directory(root, target_name)

    # Fallback lookup for role page aliases
    mapped = role_map.get(target_name)
    if mapped:
        for search_dir in search_dirs:
            if os.path.exists(search_dir):
                for root, dirs, files in os.walk(search_dir):
                    if mapped in files:
                        return send_from_directory(root, mapped)
    return None

# Serve HTML pages
@app.route('/')
def index():
    res = find_and_send('index.html')
    return res if res else ("Page not found", 404)

@app.route('/farmer')
def farmer():
    res = find_and_send('farmer.html')
    return res if res else ("Page not found", 404)

@app.route('/shopkeeper')
def shopkeeper():
    res = find_and_send('shopkeeper.html')
    return res if res else ("Page not found", 404)

@app.route('/main')
def main():
    res = find_and_send('main.html')
    return res if res else ("Page not found", 404)

@app.route('/about')
def about():
    res = find_and_send('about.html')
    return res if res else ("Page not found", 404)

@app.route('/blog')
def blog():
    res = find_and_send('blog.html')
    return res if res else ("Page not found", 404)

@app.route('/contact')
def contact():
    res = find_and_send('contact.html')
    return res if res else ("Page not found", 404)

@app.route('/chat')
def chat():
    res = find_and_send('chat.html')
    return res if res else ("Page not found", 404)

@app.route('/api/chat', methods=['POST'])
def api_chat():
    try:
        import requests
        data = request.get_json(force=True) or {}
        user_message = data.get('message', '').strip()
        
        if not user_message:
            return jsonify({"status": "success", "reply": "Hello! I am CropIntel Assistant. Ask me anything about crops, soil, fertilizers, plant disease detection, government schemes, or platform tools!"}), 200

        # Try Groq API first if key exists
        groq_key = app.config.get('GROQ_API_KEY') or os.environ.get('GROQ_API_KEY')
        if groq_key and not groq_key.startswith("gsk_vEVb"):
            try:
                headers = {
                    "Authorization": f"Bearer {groq_key}",
                    "Content-Type": "application/json"
                }
                payload = {
                    "model": "llama-3.1-8b-instant",
                    "messages": [
                        {"role": "system", "content": "You are CropIntel Assistant, an expert AI farming guide. Provide clear, actionable agricultural advice on crops, soil health, fertilizers, plant diseases, irrigation, and farming tools."},
                        {"role": "user", "content": user_message}
                    ]
                }
                response = requests.post(
                    "https://api.groq.com/openai/v1/chat/completions",
                    headers=headers,
                    json=payload,
                    timeout=8
                )
                if response.status_code == 200:
                    result = response.json()
                    reply = result['choices'][0]['message']['content']
                    return jsonify({"status": "success", "reply": reply}), 200
            except Exception as groq_err:
                logger.error(f"Groq API call failed: {groq_err}")

        # Fallback to Gemini if Groq fails or is not set
        gemini_key = app.config.get('GEMINI_API_KEY') or os.environ.get('GEMINI_API_KEY')
        if gemini_key and not gemini_key.startswith("AQ.Ab8RN"):
            try:
                prompt = f"You are CropIntel Assistant, an expert AI farming guide. Provide actionable advice for: {user_message}"
                response = model.generate_content(prompt)
                if response and response.text:
                    return jsonify({"status": "success", "reply": response.text}), 200
            except Exception as gemini_err:
                logger.error(f"Gemini API call failed: {gemini_err}")

        # Smart Agricultural Knowledge Engine Fallback
        reply = _generate_agricultural_knowledge_response(user_message)
        return jsonify({"status": "success", "reply": reply}), 200

    except Exception as e:
        logger.error(f"Chat API error: {e}")
        return jsonify({"status": "error", "message": str(e)}), 500

def _generate_agricultural_knowledge_response(msg):
    """Smart domain-aware agricultural knowledge response generator."""
    m = msg.lower().strip()

    # Option 1: Crop Recommendation & Cultivation
    if m in ['1', '1.', 'option 1', 'option1', 'opt 1', 'opt1', 'first', 'first option'] or any(k in m for k in ['crop', 'recommend', 'grow', 'harvest', 'rice', 'wheat', 'maize', 'cotton', 'sugarcane']):
        return (
            "🌾 **Option 1: Crop Selection & Cultivation Guide**:\n\n"
            "- **Rice**: Requires clayey/loamy soil, heavy rainfall (150-300mm), and 20-30°C temperature.\n"
            "- **Wheat**: Prefers well-drained loamy soil, cool winters (15-22°C), and moderate irrigation.\n"
            "- **Cotton**: Thrives in deep black cotton or alluvial soils with warm climate (22-30°C).\n"
            "- **Maize**: Highly versatile crop requiring well-drained fertile soil with balanced NPK ratio.\n\n"
            "💡 *Pro Tip*: Use our **AI Crop Recommendation Tool** to test your soil parameters and find the highest-yielding crop!"
        )

    # Option 2: Plant Disease Diagnosis & Treatment
    if m in ['2', '2.', 'option 2', 'option2', 'opt 2', 'opt2', 'second', 'second option'] or any(k in m for k in ['disease', 'blight', 'spot', 'pest', 'fungus', 'fungicide', 'detect', 'diagnose', 'symptom', 'rot', 'mildew']):
        return (
            "🔬 **Option 2: Plant Disease Diagnosis & Treatment Guide**:\n\n"
            "- **Early & Late Blight**: Causes dark brown spots with concentric rings. Apply Copper Oxychloride or Mancozeb fungicide.\n"
            "- **Bacterial Spot**: Small water-soaked lesions on leaves & fruit. Spray Streptomycin sulfate or Copper hydroxide.\n"
            "- **Powdery Mildew**: White powdery fungal film. Spray Sulfur-based fungicide or Neem oil solution (5ml/L).\n"
            "- **Leaf Curl Virus**: Transmitted by whiteflies. Use yellow sticky traps and Spray Imidacloprid (0.5ml/L).\n\n"
            "📸 *Pro Tip*: Go to our **Plant Disease Detection** tool and upload a leaf image to receive 95%+ accurate AI diagnosis!"
        )

    # Option 3: Soil Health & Fertilizer Management
    if m in ['3', '3.', 'option 3', 'option3', 'opt 3', 'opt3', 'third', 'third option'] or any(k in m for k in ['fertilizer', 'npk', 'soil', 'ph', 'urea', 'dap', 'potash', 'nitrogen', 'compost']):
        return (
            "🌱 **Option 3: Soil Health & Fertilizer Management**:\n\n"
            "1. **Nitrogen (N)**: Encourages lush vegetative growth. Apply Urea (46% N) at basal and tillering stages.\n"
            "2. **Phosphorus (P)**: Essential for strong root system. Apply DAP (18-46-0) during sowing.\n"
            "3. **Potassium (K)**: Boosts disease resistance and crop yield. Apply MOP (Muriate of Potash).\n"
            "4. **Soil pH**: Optimal range is **6.0 - 7.5**. For acidic soils (pH < 5.5), apply Agricultural Lime. For alkaline soils (pH > 8.0), add Gypsum.\n\n"
            "🧪 *Pro Tip*: Check out our **Fertilizer Calculator** to compute exact NPK doses for your field!"
        )

    # Option 4: Loans & Government Schemes
    if m in ['4', '4.', 'option 4', 'option4', 'opt 4', 'opt4', 'fourth', 'fourth option'] or any(k in m for k in ['loan', 'kcc', 'kisan', 'bank', 'scheme', 'finance', 'subsidy', 'money', 'pm-kisan']):
        return (
            "🏦 **Option 4: Agricultural Financial Support & Government Schemes**:\n\n"
            "- **Kisan Credit Card (KCC)**: Credit up to ₹3 Lakh at 4% effective interest rate with prompt repayment incentive.\n"
            "- **PM-KISAN**: Direct income support of ₹6,000 annually paid in 3 installments to eligible landholding farmers.\n"
            "- **PM Fasal Bima Yojana (PMFBY)**: Crop insurance against natural calamities, floods, drought, and pest outbreaks.\n"
            "- **PM-KUSUM**: Up to 60% subsidy for setting up solar irrigation pumps.\n\n"
            "💰 *Pro Tip*: Use our **Smart Loan Advisor** tool in the finance tab to calculate your eligibility instantly!"
        )

    # Option 5: Smart Irrigation & Water Management
    if m in ['5', '5.', 'option 5', 'option5', 'opt 5', 'opt5', 'fifth', 'fifth option'] or any(k in m for k in ['water', 'irrigate', 'drip', 'sprinkler', 'rain', 'moisture']):
        return (
            "💧 **Option 5: Smart Irrigation & Water Management**:\n\n"
            "- **Drip Irrigation**: Saves up to 60% water while delivering fertilizers directly to roots (fertigation).\n"
            "- **Sprinkler Systems**: Excellent for close-growing crops like wheat, pulses, and oilseeds.\n"
            "- **Optimal Scheduling**: Water during early morning or evening hours to reduce evaporation by up to 30%.\n\n"
            "📊 *Pro Tip*: View the **Live Weather Advisory Banner** at the top of your dashboard for rain predictions before irrigating!"
        )

    return (
        f"🤖 **CropIntel AI Smart Farming Assistant**\n\n"
        f"I am here to guide you with expert farming advice! Please select an option by typing its number (1-5) or topic:\n\n"
        f"1. 🌾 **Crop Recommendation**: Find high-yielding crops for your soil & climate.\n"
        f"2. 🔬 **Disease Diagnosis**: Upload leaf photos for instant disease detection & remedies.\n"
        f"3. 🧪 **Fertilizer Management**: Calculate precise NPK and soil pH requirements.\n"
        f"4. 🏦 **Loans & Schemes**: Explore KCC loans, PM-KISAN, and subsidies.\n"
        f"5. 💧 **Irrigation Guidance**: Save water with drip and sprinkler advice.\n\n"
        f"Type **1**, **2**, **3**, **4**, or **5** to choose!"
    )

@app.route('/reset-password/<token>')
def reset_password_page(token):
    res = find_and_send('reset-password.html')
    return res if res else ("Page not found", 404)

@app.route('/<path:filename>')
@limiter.exempt
def serve_static(filename):
    res = find_and_send(filename)
    if res:
        return res
    basename = os.path.basename(filename)
    res_base = find_and_send(basename)
    if res_base:
        return res_base
    return ("File not found", 404)


if __name__ == '__main__':
    # Use socketio.run instead of app.run for WebSocket support
    socketio.run(app, port=5000, debug=True, allow_unsafe_werkzeug=True)

#Global Error Handling 
@app.errorhandler(404)
def not_found(error):
    logger.warning("404 Error: %s", request.path)
    wants_json = (
        request.path.startswith('/api')
        or request.accept_mimetypes.best_match(['text/html', 'application/json']) == 'application/json'
    )

    if wants_json:
        return jsonify({
            "status": "error",
            "message": t('error_user_not_found')
        }), 404

    return render_template('404.html', requested_path=request.path), 404

@app.errorhandler(500)
def internal_error(error):
    logger.error("500 Error: %s", str(error), exc_info=True)
    return jsonify({
        "status": "error",
        "message": "Internal server error"
    }), 500


@app.route('/rotation')
def rotation_page():
    return render_template('crop_rotation.html')

if __name__ == '__main__':
    app.run(debug=True)
