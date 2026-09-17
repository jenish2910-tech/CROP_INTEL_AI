from backend.auth.decorators import token_required, roles_required, optional_auth

def role_required(*roles):
    return roles_required(*roles)

def admin_required(f):
    return roles_required('admin')(f)

__all__ = ['token_required', 'roles_required', 'role_required', 'admin_required', 'optional_auth']
