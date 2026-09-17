"""Crop recommendation routes."""
from flask import Blueprint, request, jsonify

crop_bp = Blueprint('crop_recommendation', __name__)


@crop_bp.route('/recommend', methods=['POST'])
def recommend_crop():
    """Recommend crops based on soil and climate parameters."""
    try:
        data = request.get_json(force=True)
        nitrogen = data.get('nitrogen', 0)
        phosphorus = data.get('phosphorus', 0)
        potassium = data.get('potassium', 0)
        temperature = data.get('temperature', 25)
        humidity = data.get('humidity', 50)
        ph = data.get('ph', 6.5)
        rainfall = data.get('rainfall', 100)

        # Rule-based crop recommendation
        recommendations = _get_crop_recommendations(
            nitrogen, phosphorus, potassium, temperature, humidity, ph, rainfall
        )

        try:
            from backend.database.mongo import mongo_manager
            mongo_manager.save_prediction(
                prediction_type="crop_recommendation",
                inputs=data,
                result=recommendations
            )
        except Exception:
            pass

        return jsonify({
            'status': 'success',
            'recommendations': recommendations
        }), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500


@crop_bp.route('/crops', methods=['GET'])
def list_crops():
    """List available crops."""
    crops = [
        {'name': 'Rice', 'season': 'Kharif', 'water_requirement': 'High'},
        {'name': 'Wheat', 'season': 'Rabi', 'water_requirement': 'Medium'},
        {'name': 'Maize', 'season': 'Kharif', 'water_requirement': 'Medium'},
        {'name': 'Cotton', 'season': 'Kharif', 'water_requirement': 'Medium'},
        {'name': 'Sugarcane', 'season': 'Kharif', 'water_requirement': 'High'},
        {'name': 'Tomato', 'season': 'Rabi', 'water_requirement': 'Medium'},
        {'name': 'Potato', 'season': 'Rabi', 'water_requirement': 'Medium'},
        {'name': 'Onion', 'season': 'Rabi', 'water_requirement': 'Low'},
        {'name': 'Soybean', 'season': 'Kharif', 'water_requirement': 'Medium'},
        {'name': 'Groundnut', 'season': 'Kharif', 'water_requirement': 'Low'},
    ]
    return jsonify({'status': 'success', 'crops': crops}), 200


def _get_crop_recommendations(n, p, k, temp, humidity, ph, rainfall):
    """Simple rule-based crop recommendation engine."""
    recommendations = []

    if 20 <= temp <= 30 and humidity > 60 and rainfall > 150:
        recommendations.append({
            'crop': 'Rice',
            'confidence': 0.85,
            'confidence_percentage': '85%',
            'confidence_category': 'High Confidence',
            'reason': 'High rainfall and humidity suit paddy cultivation'
        })
    if 15 <= temp <= 25 and ph >= 6.0 and rainfall < 150:
        recommendations.append({
            'crop': 'Wheat',
            'confidence': 0.80,
            'confidence_percentage': '80%',
            'confidence_category': 'High Confidence',
            'reason': 'Moderate temperature and lower rainfall ideal for wheat'
        })
    if n > 40 and temp > 20:
        recommendations.append({
            'crop': 'Maize',
            'confidence': 0.75,
            'confidence_percentage': '75%',
            'confidence_category': 'Moderate Confidence',
            'reason': 'High nitrogen content and warm temperature'
        })
    if k > 30 and 6.0 <= ph <= 7.5:
        recommendations.append({
            'crop': 'Tomato',
            'confidence': 0.70,
            'confidence_percentage': '70%',
            'confidence_category': 'Moderate Confidence',
            'reason': 'Good potassium and near-neutral pH'
        })
    if p > 30 and rainfall < 100:
        recommendations.append({
            'crop': 'Groundnut',
            'confidence': 0.72,
            'confidence_percentage': '72%',
            'confidence_category': 'Moderate Confidence',
            'reason': 'High phosphorus and low water requirement'
        })

    if not recommendations:
        recommendations.append({
            'crop': 'Mixed Vegetables',
            'confidence': 0.60,
            'confidence_percentage': '60%',
            'confidence_category': 'Standard Confidence',
            'reason': 'General recommendation based on input parameters'
        })

    for rec in recommendations:
        if 'confidence_percentage' not in rec:
            rec['confidence_percentage'] = f"{int(rec['confidence'] * 100)}%"
        if 'confidence_category' not in rec:
            c = rec['confidence']
            rec['confidence_category'] = 'High Confidence' if c >= 0.8 else ('Moderate Confidence' if c >= 0.65 else 'Standard Confidence')

    recommendations.sort(key=lambda x: x['confidence'], reverse=True)
    return recommendations
