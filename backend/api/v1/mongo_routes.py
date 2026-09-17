from flask import Blueprint, jsonify, request
from backend.database.mongo import mongo_manager

mongo_bp = Blueprint('mongo_api', __name__, url_prefix='/api/v1/mongo')

@mongo_bp.route('/health', methods=['GET'])
def mongo_health():
    """Endpoint to check MongoDB connection status and collection statistics."""
    stats = mongo_manager.get_stats()
    status_code = 200 if stats.get('connected') else 503
    return jsonify({
        "status": "success" if stats.get('connected') else "error",
        "data": stats
    }), status_code

@mongo_bp.route('/predictions', methods=['GET'])
def get_mongo_predictions():
    """Endpoint to fetch stored predictions from MongoDB."""
    if not mongo_manager.is_connected():
        return jsonify({"status": "error", "message": "MongoDB is not connected"}), 503

    limit = request.args.get('limit', default=20, type=int)
    db = mongo_manager.get_db()
    
    try:
        cursor = db['predictions'].find({}, {'_id': 0}).sort('created_at', -1).limit(limit)
        predictions = list(cursor)
        return jsonify({
            "status": "success",
            "count": len(predictions),
            "predictions": predictions
        }), 200
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@mongo_bp.route('/collections/<collection_name>', methods=['GET'])
def get_collection_documents(collection_name):
    """Endpoint to fetch documents from a specific MongoDB collection for inspection."""
    if not mongo_manager.is_connected():
        return jsonify({"status": "error", "message": "MongoDB is not connected"}), 503

    limit = request.args.get('limit', default=50, type=int)
    db = mongo_manager.get_db()
    
    if collection_name not in db.list_collection_names():
        return jsonify({"status": "error", "message": f"Collection '{collection_name}' not found"}), 404

    try:
        cursor = db[collection_name].find({}, {'_id': 0}).limit(limit)
        docs = list(cursor)
        return jsonify({
            "status": "success",
            "collection": collection_name,
            "count": len(docs),
            "documents": docs
        }), 200
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500
