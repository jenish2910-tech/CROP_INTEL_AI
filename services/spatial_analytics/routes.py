"""Spatial analytics routes."""
from flask import Blueprint, jsonify, request

spatial_bp = Blueprint('spatial_analytics', __name__, url_prefix='/api/spatial')


@spatial_bp.route('/ndvi', methods=['POST'])
def calculate_ndvi():
    """Calculate NDVI from satellite imagery or parameters."""
    return jsonify({
        'status': 'success',
        'ndvi_score': 0.72,
        'health': 'Good',
        'message': 'Vegetation is healthy.'
    }), 200


@spatial_bp.route('/map', methods=['GET'])
def get_map_data():
    """Get spatial map data for a farm."""
    return jsonify({
        'status': 'success',
        'layers': ['ndvi', 'moisture', 'temperature'],
        'coordinates': {'lat': 20.5937, 'lng': 78.9629}
    }), 200
