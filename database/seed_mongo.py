import os
import logging
from datetime import datetime, timezone
from dotenv import load_dotenv
from pymongo import MongoClient

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("seed_mongo")

# Load environment variables
dotenv_path = os.path.join(os.path.dirname(__file__), '..', '.env')
load_dotenv(dotenv_path=dotenv_path, override=True)

MONGO_URI = os.getenv('MONGO_URI', 'mongodb://localhost:27017/cropintel')

def seed_database():
    """Populate initial MongoDB collections with realistic agricultural data for CropIntel."""
    logger.info(f"Connecting to MongoDB URI: {MONGO_URI}")
    
    client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=10000)
    db = client.get_database('cropintel')
    
    # 1. Crops Collection
    crops = [
        {"name": "Rice", "category": "Cereal", "optimal_N": 90, "optimal_P": 42, "optimal_K": 43, "optimal_ph": 6.5, "rainfall": 200, "temperature": 23.6},
        {"name": "Maize", "category": "Cereal", "optimal_N": 78, "optimal_P": 47, "optimal_K": 20, "optimal_ph": 6.2, "rainfall": 82, "temperature": 22.3},
        {"name": "Chickpea", "category": "Pulse", "optimal_N": 40, "optimal_P": 67, "optimal_K": 79, "optimal_ph": 7.3, "rainfall": 80, "temperature": 18.8},
        {"name": "Cotton", "category": "Commercial", "optimal_N": 117, "optimal_P": 46, "optimal_K": 19, "optimal_ph": 6.9, "rainfall": 70, "temperature": 25.1},
        {"name": "Wheat", "category": "Cereal", "optimal_N": 100, "optimal_P": 50, "optimal_K": 40, "optimal_ph": 6.8, "rainfall": 60, "temperature": 15.5}
    ]
    db['crops'].delete_many({})
    db['crops'].insert_many(crops)
    logger.info(f"Seeded {len(crops)} crops into MongoDB 'crops' collection.")

    # 2. Soil Data Collection
    soil_records = [
        {"location": "Punjab Farm A", "soil_type": "Alluvial", "N": 85, "P": 40, "K": 45, "ph": 6.7, "moisture": 32.5, "tested_at": datetime.now(timezone.utc).isoformat()},
        {"location": "Gujarat Plot 12", "soil_type": "Black Soil", "N": 60, "P": 50, "K": 30, "ph": 7.2, "moisture": 28.0, "tested_at": datetime.now(timezone.utc).isoformat()},
        {"location": "Karnataka Region 3", "soil_type": "Red Soil", "N": 45, "P": 60, "K": 75, "ph": 6.1, "moisture": 24.0, "tested_at": datetime.now(timezone.utc).isoformat()}
    ]
    db['soil_data'].delete_many({})
    db['soil_data'].insert_many(soil_records)
    logger.info(f"Seeded {len(soil_records)} soil readings into MongoDB 'soil_data' collection.")

    # 3. Users Collection
    users = [
        {"user_id": "usr_farmer_01", "username": "Rajesh Kumar", "email": "rajesh@cropintel.io", "role": "farmer", "location": "Punjab", "created_at": datetime.now(timezone.utc).isoformat()},
        {"user_id": "usr_expert_01", "username": "Dr. Anita Sharma", "email": "anita@cropintel.io", "role": "expert", "specialty": "Soil Science", "created_at": datetime.now(timezone.utc).isoformat()},
        {"user_id": "usr_admin_01", "username": "System Admin", "email": "admin@cropintel.io", "role": "admin", "created_at": datetime.now(timezone.utc).isoformat()}
    ]
    db['users'].delete_many({})
    db['users'].insert_many(users)
    logger.info(f"Seeded {len(users)} users into MongoDB 'users' collection.")

    # 4. Predictions Collection
    predictions = [
        {
            "prediction_type": "crop_recommendation",
            "inputs": {"N": 90, "P": 42, "K": 43, "temperature": 23.6, "humidity": 82.0, "ph": 6.5, "rainfall": 202.9},
            "result": {"recommended_crop": "Rice", "confidence": 0.96},
            "user_id": "usr_farmer_01",
            "created_at": datetime.now(timezone.utc).isoformat()
        },
        {
            "prediction_type": "disease_detection",
            "inputs": {"image_name": "leaf_sample_01.jpg", "crop": "Tomato"},
            "result": {"disease": "Tomato Early Blight", "remedy": "Apply copper-based fungicide", "confidence": 0.92},
            "user_id": "usr_farmer_01",
            "created_at": datetime.now(timezone.utc).isoformat()
        }
    ]
    db['predictions'].delete_many({})
    db['predictions'].insert_many(predictions)
    logger.info(f"Seeded {len(predictions)} prediction records into MongoDB 'predictions' collection.")

    # 5. Audit Logs Collection
    audit_logs = [
        {"action": "DATABASE_INITIALIZATION", "user_id": "system", "details": {"db_engine": "MongoDB", "uri_type": "Atlas Cloud"}, "timestamp": datetime.now(timezone.utc).isoformat()},
        {"action": "USER_LOGIN", "user_id": "usr_farmer_01", "ip_address": "127.0.0.1", "timestamp": datetime.now(timezone.utc).isoformat()}
    ]
    db['audit_logs'].delete_many({})
    db['audit_logs'].insert_many(audit_logs)
    logger.info(f"Seeded {len(audit_logs)} audit log records into MongoDB 'audit_logs' collection.")

    # Summary
    print("\n[SUCCESS] MongoDB Database Seeding Complete!")
    print(f"Database: {db.name}")
    print("Collections created:")
    for col in db.list_collection_names():
        print(f"  - {col}: {db[col].count_documents({})} documents")

if __name__ == '__main__':
    seed_database()
