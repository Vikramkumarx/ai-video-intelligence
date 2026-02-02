FROM python:3.9

# Create working directory
WORKDIR /code

# Copy requirements from backend
COPY ./backend/requirements.txt /code/requirements.txt

# Install dependencies
RUN pip install --no-cache-dir --upgrade -r /code/requirements.txt

# Copy the entire project
COPY . .

# Set working directory to backend where app.py resides
WORKDIR /code/backend

# Create uploads folder
RUN mkdir -p uploads
RUN chmod 777 uploads

# Expose the port
EXPOSE 7860

# Run the application
CMD ["python", "app.py"]
