from services.crop_recommendation.routes import _get_crop_recommendations
from backend.services.crop_advisory_service import CropAdvisoryService

def test_crop_recommendation_routes_confidence():
    recs = _get_crop_recommendations(
        n=50, p=40, k=35, temp=25, humidity=70, ph=6.5, rainfall=180
    )
    assert len(recs) > 0
    first = recs[0]
    assert 'confidence' in first
    assert 'confidence_percentage' in first
    assert 'confidence_category' in first
    assert isinstance(first['confidence'], float)
    assert first['confidence_percentage'].endswith('%')

def test_crop_advisory_service_confidence(monkeypatch):
    class MockWeather:
        temperature = 25
        humidity = 65
        weather_condition = 'Optimal'

    monkeypatch.setattr('backend.services.crop_advisory_service.WeatherService.get_latest_weather', lambda loc: MockWeather())

    res = CropAdvisoryService.get_crop_recommendations('Pune')
    assert 'recommendations' in res
    recs = res['recommendations']
    assert len(recs) > 0
    first = recs[0]
    assert 'confidence' in first
    assert 'confidence_level' in first
    assert 'confidence_percentage' in first
    assert 'confidence_category' in first
    assert first['confidence_percentage'].endswith('%')
