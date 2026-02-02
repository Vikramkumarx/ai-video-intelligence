from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import os
import time
import json
import sqlite3
import google.generativeai as genai
from dotenv import load_dotenv
from flask_bcrypt import Bcrypt
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity

load_dotenv()

# Serve from 'static_build' which is in the same directory as app.py
app = Flask(__name__, static_folder='static_build', static_url_path='')
CORS(app)
bcrypt = Bcrypt(app)
app.config['JWT_SECRET_KEY'] = 'super-secret-cyberpunk-key'
jwt = JWTManager(app)

UPLOAD_FOLDER = 'uploads'
if not os.path.exists(UPLOAD_FOLDER):
    os.makedirs(UPLOAD_FOLDER)

# --- Database Setup ---
DB_NAME = "users.db"

def init_db():
    try:
        conn = sqlite3.connect(DB_NAME)
        c = conn.cursor()
        c.execute('''CREATE TABLE IF NOT EXISTS users
                     (id INTEGER PRIMARY KEY AUTOINCREMENT, 
                      username TEXT UNIQUE NOT NULL, 
                      password TEXT NOT NULL)''')
        conn.commit()
        conn.close()
    except Exception as e:
        print(f"DB Init Error: {e}")

init_db()

# --- Auth Routes ---
@app.route('/register', methods=['POST'])
def register():
    data = request.json
    username = data.get('username')
    password = data.get('password')

    if not username or not password:
        return jsonify({"error": "Missing username or password"}), 400

    hashed_pw = bcrypt.generate_password_hash(password).decode('utf-8')

    try:
        conn = sqlite3.connect(DB_NAME)
        c = conn.cursor()
        c.execute("INSERT INTO users (username, password) VALUES (?, ?)", (username, hashed_pw))
        conn.commit()
        conn.close()
        return jsonify({"message": "User registered successfully!"}), 201
    except sqlite3.IntegrityError:
        return jsonify({"error": "Username already exists"}), 409
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')

    try:
        conn = sqlite3.connect(DB_NAME)
        c = conn.cursor()
        c.execute("SELECT password FROM users WHERE username=?", (username,))
        record = c.fetchone()
        conn.close()

        if record and bcrypt.check_password_hash(record[0], password):
            access_token = create_access_token(identity=username)
            return jsonify({"token": access_token, "username": username}), 200
        else:
            return jsonify({"error": "Invalid credentials"}), 401
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- AI Logic ---
def analyze_with_gemini(video_path, api_key):
    try:
        genai.configure(api_key=api_key)
        
        video_file = genai.upload_file(path=video_path)
        while video_file.state.name == "PROCESSING":
            time.sleep(2)
            video_file = genai.get_file(video_file.name)
            
        if video_file.state.name == "FAILED":
            raise ValueError("Video processing failed.")
            
        model = genai.GenerativeModel(model_name="gemini-1.5-flash")
        
        prompt = """
        Analyze this video and provide a JSON response with the following structure:
        {
          "summary": "Executive summary of the video",
          "summary_hindi": "Translate the executive summary into Hindi",
          "sentiment": "Positive, Neutral, or Negative",
          "transcription": "Key speech transcription",
          "chapters": [ {"timestamp": "MM:SS", "title": "Chapter Title"} ],
          "viral_clips": [ {"timestamp": "MM:SS", "description": "Why this is viral"} ],
          "brand_safety": { "score": 100, "level": "Safe", "warnings": [] },
          "blog_post": "A short engaging blog post about this video (markdown supported)",
          "quiz": [ {"question": "Question?", "options": ["A", "B", "C"], "correct": 0} ],
          "entities": {
            "people": [],
            "organizations": [],
            "locations": []
          },
          "keywords": ["tag1", "tag2"],
          "objects_detected": [
            {"label": "Object Name", "confidence": 0.95, "timestamp": "00:00"}
          ]
        }
        Return ONLY valid JSON.
        """
        
        response = model.generate_content([video_file, prompt], request_options={"timeout": 600})
        text = response.text.replace('```json', '').replace('```', '').strip()
        return json.loads(text)
        
    except Exception as e:
        print(f"Gemini Error: {e}")
        return None

def get_mock_data():
    return {
        "note": "MOCK DATA (Backend not connected to Gemini or API Key missing)",
        "summary": "This is a simulated analysis providing deep insights into the video content. The system detects a tech-focused presentation with high engagement potential.",
        "summary_hindi": "यह वीडियो सामग्री का एक Simulated विश्लेषण है। सिस्टम उच्च जुड़ाव क्षमता के साथ एक तकनीकी-केंद्रित प्रस्तुति का पता लगाता है।",
        "sentiment": "Positive/Excited",
        "transcription": "Welcome to the future of AI. Today we are demonstrating the Cortex neural engine...",
        "chapters": [
            {"timestamp": "00:10", "title": "Introduction to AI"},
            {"timestamp": "01:30", "title": "Neural Network Demo"},
            {"timestamp": "02:45", "title": "Future Roadmap"}
        ],
        "viral_clips": [
            {"timestamp": "00:45", "description": "Mind-blowing demo reveal"},
            {"timestamp": "02:10", "description": "Funny blooper moment"},
            {"timestamp": "03:20", "description": "Inspirational closing quote"}
        ],
        "brand_safety": {
            "score": 98,
            "level": "Safe",
            "warnings": ["Minor loud audio detected at 02:00"]
        },
        "blog_post": "# The Future is Here\n\nIn this incredible video, we explore the boundaries of artificial intelligence. From neural networks to automated decision making, the presenter guides us through a journey of technological marvels.\n\n**Key Takeaways:**\n* AI is faster than ever.\n* Integration is seamless.\n* The future looks bright.\n\nWatch the full video to see the live demo!",
        "quiz": [
            {
                "question": "What is the name of the engine mentioned?",
                "options": ["Vortex", "Cortex", "Matrix", "Vertex"],
                "correct": 1
            },
            {
                "question": "What is the sentiment of the video?",
                "options": ["Sad", "Neutral", "Positive", "Angry"],
                "correct": 2
            }
        ],
        "entities": {
            "people": ["Sam Altman", "Presenter"],
            "organizations": ["OpenAI", "Google"],
            "locations": ["San Francisco", "Tech Hub"]
        },
        "keywords": ["Artificial Intelligence", "Future", "Tech", "Innovation", "Coding"],
        "objects_detected": [
            {"timestamp": "00:15", "label": "Laptop", "confidence": 0.98},
            {"timestamp": "00:45", "label": "Smartphone", "confidence": 0.92},
            {"timestamp": "01:20", "label": "Coffee Cup", "confidence": 0.85},
            {"timestamp": "02:10", "label": "Person", "confidence": 0.99}
        ]
    }

@app.route('/health', methods=['GET'])
def health_check():
    has_key = bool(os.getenv('GEMINI_API_KEY'))
    return jsonify({
        "status": "healthy", 
        "service": "AI Video Intelligence Backend",
        "configured": has_key
    })

def get_api_key(request):
    header_key = request.headers.get('x-api-key')
    if header_key and header_key.strip():
        return header_key
    return os.getenv('GEMINI_API_KEY')

@app.route('/upload', methods=['POST'])
def upload_video():
    if 'video' not in request.files:
        return jsonify({"error": "No video file provided"}), 400
    video = request.files['video']
    filename = os.path.join(UPLOAD_FOLDER, video.filename)
    video.save(filename)
    return jsonify({"message": "Video uploaded successfully", "filename": video.filename, "path": filename})

@app.route('/process', methods=['POST'])
def process_video():
    data = request.json
    filename = data.get('filename')
    path = data.get('path')
    api_key = get_api_key(request)
    
    if not path and filename:
        path = os.path.join(UPLOAD_FOLDER, os.path.basename(filename))
    if not path or not os.path.exists(path):
        return jsonify({"error": "File not found"}), 400

    if api_key and api_key.startswith("AIza"):
        print("Using Real Gemini AI...")
        res = analyze_with_gemini(path, api_key)
        if res: return jsonify(res)
    
    time.sleep(2)
    return jsonify(get_mock_data())

@app.route('/chat', methods=['POST'])
def chat_with_video():
    data = request.json
    question = data.get('question')
    context = data.get('context')
    api_key = get_api_key(request)
    
    if api_key and api_key.startswith("AIza"):
        try:
            genai.configure(api_key=api_key)
            model = genai.GenerativeModel('gemini-1.5-flash')
            prompt = f"Video Data: {json.dumps(context)} \n Question: {question}"
            response = model.generate_content(prompt)
            return jsonify({"answer": response.text})
        except Exception as e:
            return jsonify({"error": str(e)}), 500
    else:
        return jsonify({"answer": "I can only answer about specific data points like summary or objects in Mock Mode."})

# --- Static File Serving for Deployment ---
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve(path):
    if path != "" and os.path.exists(app.static_folder + '/' + path):
        return send_from_directory(app.static_folder, path)
    else:
        return send_from_directory(app.static_folder, 'index.html')

if __name__ == '__main__':
    # Use HF Space port 7860
    print("Starting AI Video Intelligence Backend on port 7860")
    app.run(debug=True, host='0.0.0.0', port=7860)
