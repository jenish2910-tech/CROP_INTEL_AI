translations = {
    'en': {
        'welcome': 'Welcome to CropIntel',
        'dashboard': 'Dashboard',
    },
    'hi': {
        'welcome': 'CropIntel me svagat hai',
        'dashboard': 'Dashboard',
    }
}

def get_translation(lang, key):
    return translations.get(lang, {}).get(key, translations['en'].get(key, key))

