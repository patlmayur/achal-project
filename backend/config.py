import os
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = os.path.abspath(os.path.dirname(__file__))

class Config:
    SECRET_KEY = os.getenv('SECRET_KEY', 'college_super_secret_jwt_key_2026_!@#$')
    JWT_SECRET_KEY = os.getenv('JWT_SECRET_KEY', 'college_jwt_access_secret_key_998877')
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(days=7)
    
    # 20 MB max file upload
    MAX_CONTENT_LENGTH = 20 * 1024 * 1024
    UPLOAD_FOLDER = os.path.join(BASE_DIR, 'uploads')
    ALLOWED_EXTENSIONS = {'pdf', 'doc', 'docx'}
    
    # MySQL Database Config
    MYSQL_USER = os.getenv('MYSQL_USER', 'root')
    MYSQL_PASSWORD = os.getenv('MYSQL_PASSWORD', 'root')
    MYSQL_HOST = os.getenv('MYSQL_HOST', 'localhost')
    MYSQL_PORT = os.getenv('MYSQL_PORT', '3306')
    MYSQL_DB = os.getenv('MYSQL_DB', 'college_portal')
    
    # Check if custom DB URI provided, else construct MySQL or fallback
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # SMTP Email Configuration for OTP Verification
    SMTP_HOST = os.getenv('SMTP_HOST', '')
    SMTP_PORT = int(os.getenv('SMTP_PORT', '587'))
    SMTP_USER = os.getenv('SMTP_USER', '')
    SMTP_PASSWORD = os.getenv('SMTP_PASSWORD', '')
    SMTP_FROM = os.getenv('SMTP_FROM', os.getenv('SMTP_USER', 'noreply@mayurdemoclg.edu.in'))
    
    @classmethod
    def get_database_uri(cls):
        custom_uri = os.getenv('DATABASE_URL')
        if custom_uri:
            if custom_uri.startswith('postgres://'):
                custom_uri = custom_uri.replace('postgres://', 'postgresql://', 1)
            return custom_uri
            
        # Try MySQL connection check
        try:
            import pymysql
            conn = pymysql.connect(
                host=cls.MYSQL_HOST,
                user=cls.MYSQL_USER,
                password=cls.MYSQL_PASSWORD,
                port=int(cls.MYSQL_PORT),
                connect_timeout=2
            )
            # Create database if not exists
            with conn.cursor() as cursor:
                cursor.execute(f"CREATE DATABASE IF NOT EXISTS `{cls.MYSQL_DB}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;")
            conn.close()
            return f"mysql+pymysql://{cls.MYSQL_USER}:{cls.MYSQL_PASSWORD}@{cls.MYSQL_HOST}:{cls.MYSQL_PORT}/{cls.MYSQL_DB}?charset=utf8mb4"
        except Exception as e:
            # Fallback to local SQLite if MySQL credentials are not configured or refused
            print(f"[Database Notice] MySQL connection not established ({e}). Falling back to SQLite database.")
            sqlite_path = os.path.join(BASE_DIR, 'college_portal.db')
            return f"sqlite:///{sqlite_path}"
