# Time2Study - Server Side

This is the **server-side** codebase for the online study platform **Time2Study**. Built with Node.js, Express.js, and MongoDB, it serves as the backend API to support user authentication, session management, role-based dashboards, and payment functionality.

## 🌐 Live Client

👉 [Visit Time2Study Website](https://cozy-croquembouche-05ee2c.netlify.app/)

## 📦 Technologies Used

* **Node.js**
* **Express.js**
* **MongoDB**
* **Stripe (for payments)**
* **CORS**
* **dotenv**

## 🔐 Environment Variables (.env)

To run the server, you must configure a `.env` file in the root directory:

```
PORT=5000
MONGODB_URI=your_mongodb_connection_string
STRIPE_KEY=your_stripe_secret_key
```

## 📁 Folder Structure (Simplified)

```
├── index.js            # Entry point of the server
├── .env                # Environment config
├── package.json        # Project metadata and dependencies
```

## 🚀 Features

* 🔐 **JWT-free auth** via Firebase (client handles auth, server verifies users)
* 🧑‍🏫 Role-based access for Student, Tutor, and Admin
* 🧾 Stripe payment integration for paid sessions
* 📚 Admin approval workflow for tutor session creation
* ❌ Session rejection/resubmission support
* 📊 CRUD APIs for users, sessions, and materials

## 🛠️ Available API Endpoints

| Method  | Route                  | Description                                     |
| ------- | ---------------------- | ----------------------------------------------- |
| `GET`   | `/users`               | Fetch all users                                 |
| `POST`  | `/users`               | Create new user                                 |
| `PATCH` | `/users/role/:id`      | Update user role                                |
| `POST`  | `/sessions`            | Tutor creates session (admin approval required) |
| `GET`   | `/sessions`            | View all sessions                               |
| `PATCH` | `/sessions-status/:id` | Admin approves/rejects session                  |
| `POST`  | `/order`               | Place booking / payment                         |

> Note: Routes may use query parameters for filtering (e.g., by email).

## 🧪 Run Locally

1. Clone the repository:

```bash
git clone https://github.com/Programming-Hero-Web-Course4/b11a12-server-side-mohammad-oli56.git
```

2. Navigate to the project folder:

```bash
cd b11a12-server-side-mohammad-oli56
```

3. Install dependencies:

```bash
npm install
```

4. Set up your `.env` file with valid credentials.

5. Run the server:

```bash
npm start
```

## 📫 Contact

* 📧 Email: [olimohammad286@gmail.com](mailto:olimohammad286@gmail.com)
* 💼 GitHub: [mohammad-oli56](https://github.com/mohammad-oli56)

---

Made with ❤️ by [Mohammad Oli](https://github.com/mohammad-oli56) for Time2Study 🚀
