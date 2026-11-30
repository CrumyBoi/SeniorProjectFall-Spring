# SeniorProjectFall-Spring

Start with: npm start

Host from PC: npm start --tunnel

You might need to log in to expo from the terminal in order to host, guess it changed from last time

login: npx expo login 



# Backend Setup

1. Open a terminal and go into the backend folder:
   ```bash
   cd backend
   ```

2. Create a virtual environment:
   ```bash
   python -m venv .venv
   ```

3. Activate the virtual environment:

   Windows (PowerShell):
   ```bash
   .venv\Scripts\Activate.ps1
   ```

   Windows (Command Prompt):
   ```bash
   .venv\Scripts\activate
   ```

   macOS/Linux:
   ```bash
   source .venv/bin/activate
   ```

4. Install the backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```

   You can check the installed packages with:
   ```bash
   pip list

end