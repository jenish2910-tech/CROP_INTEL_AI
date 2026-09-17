from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

limiter = Limiter(
    key_func=get_remote_address,
    default_limits=["500000 per day", "100000 per hour"],
    storage_uri="memory://"
)
