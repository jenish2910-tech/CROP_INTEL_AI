import os
try:
    from celery import Celery
except ImportError:
    class Celery:
        def __init__(self, *args, **kwargs):
            self.conf = {}
        def task(self, *args, **kwargs):
            def decorator(f):
                f.delay = f
                return f
            return decorator

# Redis URL from environment or default
REDIS_URL = os.environ.get('REDIS_URL', 'redis://localhost:6379/0')

def make_celery(app):
    try:
        from celery import Celery as RealCelery
        celery = RealCelery(
            app.import_name,
            broker=app.config.get('REDIS_URL', 'redis://localhost:6379/0'),
            backend=app.config.get('REDIS_URL', 'redis://localhost:6379/0')
        )
        celery.conf.update(app.config)
        return celery
    except ImportError:
        return Celery()

    class ContextTask(celery.Task):
        def __call__(self, *args, **kwargs):
            with app.app_context():
                return self.run(*args, **kwargs)

    celery.Task = ContextTask
    return celery

# Simple instance for module-level imports
celery_app = make_celery(type('App', (), {'import_name': 'cropintel', 'config': {'REDIS_URL': REDIS_URL}})())
celery = celery_app

celery_app.conf.update(
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='Asia/Kolkata',
    enable_utc=True,
    task_track_started=True,
    task_time_limit=300,
    worker_prefetch_multiplier=1,
    beat_schedule={
        'update-market-prices-every-hour': {
            'task': 'tasks.update_market_prices',
            'schedule': 3600.0,  # 1 hour
        },
        'hourly-freshness-pricing': {
            'task': 'tasks.hourly_freshness_pricing_update',
            'schedule': 3600.0,
        },
        'pathogen-propagation-simulation': {
            'task': 'tasks.pathogen_propagation_run',
            'schedule': 1800.0, # Every 30 mins
        }
    }
)
