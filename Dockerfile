FROM node:20-slim

# Install Python, pip, venv, and libgomp1 (often required by XGBoost/scikit-learn wheels)
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    python3-venv \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Create app directory
WORKDIR /app

# Copy package.json and install Node dependencies
COPY package*.json ./
RUN npm install

# Copy Python requirements
COPY python_ml/requirements.txt ./python_ml/

# Create a Python virtual environment and install dependencies
RUN python3 -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"
RUN pip3 install --no-cache-dir -r python_ml/requirements.txt

# Copy the rest of the application code
COPY . .

# Build the React frontend for production
RUN npm run build

# Render uses the PORT environment variable; default to 3000
EXPOSE 3000

# Start the Node.js server (which will automatically start the Python backend)
CMD ["npm", "run", "dev"]
