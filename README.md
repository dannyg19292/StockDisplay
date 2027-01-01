Stock Display App
A full-stack web app for looking up stocks, viewing price history and keeping a personal watchlist.

Live demo: https://YOUR-ID.cloudfront.net

Features
Account signup and login using JSON Web Tokens (JWT)
Stock search with daily price data from Alpha Vantage
Price charts with 1 week, 1 month, 3 month and 6 month views
A saved watchlist for each user
Tech stack
Frontend: React, Vite, Chart.js
Backend: Python, Flask, Gunicorn
Database: SQLite
Deployment: AWS Elastic Beanstalk with CloudFront for HTTPS
Screenshots

Add screenshots here.

Running locally

You need Python, Node.js and a free Alpha Vantage API key.

Create a .env file in the project root (the folder that contains the backend folder):
ALPHAVANTAGE_API_KEY=your_api_key
key_user=a_long_random_secret
Start the backend:
cd BackEnd
pip install -r requirements.txt
python app.py

In a second terminal, start the frontend:
cd FrontEnd
npm install
npm run dev
Open the address that Vite prints.
Limitations
Alpha Vantage's free key allows 25 requests per day, so stock data may be temporarily unavailable.
The deployed SQLite database can be reset when the app is redeployed.
