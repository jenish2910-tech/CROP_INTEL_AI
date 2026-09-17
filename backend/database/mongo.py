import os
import logging
from datetime import datetime, timezone
from pymongo import MongoClient
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError

logger = logging.getLogger(__name__)

class MongoManager:
    """Manager class for MongoDB interactions in CropIntel."""
    
    def __init__(self, app=None):
        self.client = None
        self.db = None
        if app is not None:
            self.init_app(app)

    def init_app(self, app):
        """Initialize MongoDB client using application configuration."""
        mongo_uri = app.config.get('MONGO_URI') or os.getenv('MONGO_URI', 'mongodb://localhost:27017/cropintel')
        try:
            self.client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)
            # Trigger server connection test
            self.client.admin.command('ping')
            
            # Extract database name or default to 'cropintel'
            db_name = app.config.get('MONGO_DBNAME', 'cropintel')
            self.db = self.client.get_database(db_name)
            logger.info(f"Successfully connected to MongoDB database '{db_name}' via MongoManager.")
        except (ConnectionFailure, ServerSelectionTimeoutError, Exception) as err:
            logger.error(f"Failed to connect to MongoDB: {err}")
            self.client = None
            self.db = None

    def is_connected(self):
        """Check if MongoDB client is active and reachable."""
        if not self.client:
            return False
        try:
            self.client.admin.command('ping')
            return True
        except Exception:
            return False

    def get_db(self):
        """Get the active MongoDB database object."""
        return self.db

    def get_collection(self, collection_name):
        """Get a specific collection from the MongoDB database."""
        if self.db is not None:
            return self.db[collection_name]
        return None

    # Convenience Data Access Methods

    def save_prediction(self, prediction_type, inputs, result, user_id=None):
        """Save a machine learning prediction record to MongoDB 'predictions' collection."""
        if self.db is None:
            return None
        
        record = {
            "prediction_type": prediction_type,
            "inputs": inputs,
            "result": result,
            "user_id": user_id,
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        try:
            res = self.db['predictions'].insert_one(record)
            return str(res.inserted_id)
        except Exception as e:
            logger.error(f"Error saving prediction to MongoDB: {e}")
            return None

    def save_audit_log(self, action, user_id, details=None, ip_address=None):
        """Save an audit log entry to MongoDB 'audit_logs' collection."""
        if self.db is None:
            return None
            
        record = {
            "action": action,
            "user_id": user_id,
            "details": details or {},
            "ip_address": ip_address,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        try:
            res = self.db['audit_logs'].insert_one(record)
            return str(res.inserted_id)
        except Exception as e:
            logger.error(f"Error saving audit log to MongoDB: {e}")
            return None

    def save_user(self, user_id, email, username, role="farmer", full_name=None, phone=None, location=None):
        """Save or update user record in MongoDB 'users' collection."""
        if self.db is None:
            return None

        user_doc = {
            "user_id": str(user_id),
            "email": email,
            "username": username,
            "full_name": full_name or username,
            "role": role,
            "phone": phone or "",
            "location": location or "",
            "is_active": True,
            "verification_status": "verified",
            "account_status": "Active",
            "updated_at": datetime.now(timezone.utc).isoformat()
        }
        try:
            self.db['users'].update_one(
                {"email": email},
                {"$set": user_doc, "$setOnInsert": {"created_at": datetime.now(timezone.utc).isoformat()}},
                upsert=True
            )
            return True
        except Exception as e:
            logger.error(f"Error saving user to MongoDB: {e}")
            return False

    def get_stats(self):
        """Get collection statistics for monitoring."""
        if self.db is None:
            return {"connected": False, "collections": {}}
        
        try:
            collections = self.db.list_collection_names()
            stats = {}
            for col in collections:
                stats[col] = self.db[col].count_documents({})
            return {
                "connected": True,
                "database": self.db.name,
                "collections": stats
            }
        except Exception as e:
            return {"connected": False, "error": str(e)}

# Singleton instance
mongo_manager = MongoManager()
