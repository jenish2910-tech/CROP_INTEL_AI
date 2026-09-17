import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score
import joblib
import json

# Load dataset
csv_path = './Crop_recommendation.csv'
df = pd.read_csv(csv_path)

# Features and target
X = df.drop('label', axis=1)
y = df['label']

# Encode target labels
le = LabelEncoder()
y_encoded = le.fit_transform(y)

# Split data for evaluation
X_train, X_test, y_train, y_test = train_test_split(X, y_encoded, test_size=0.2, random_state=42)

# Train model
clf = RandomForestClassifier(n_estimators=100, random_state=42)
clf.fit(X_train, y_train)

# Evaluate model
y_pred = clf.predict(X_test)
accuracy = accuracy_score(y_test, y_pred)

# Save model and label encoder
joblib.dump(clf, 'model/rf_model.pkl')
joblib.dump(le, 'model/label_encoder.pkl')

# Save accuracy score
with open('model/accuracy.json', 'w') as f:
    json.dump({'accuracy_score': accuracy}, f)

print(f'Model and label encoder saved successfully! Accuracy: {accuracy * 100:.2f}%')
