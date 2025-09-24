# Campus Guardian - Comprehensive Disaster Preparedness Platform

Campus Guardian is a holistic, multi-faceted platform designed to enhance disaster preparedness in educational institutions. It provides different access levels for students, teachers, and administrators with interactive learning modules, gamified drills, and real-time emergency management tools.

## 🚀 Features

### For Students
- **Interactive Learning Modules**: Animated videos, interactive quizzes, and engaging lessons on various disasters
- **Gamified Drills**: Story - based simulations of disaster scenarios with scoring and leaderboards
- **Regional-Specific Content**: Location-based modules relevant to specific vulnerabilities
- **Emergency Contact Directory**: Quick access to campus and emergency service contacts
- **Progress Tracking**: Achievements, badges, and preparedness scores

### For Teachers and Administrative Staff
- **Custom Content Creation**: Dashboard for creating and modifying learning modules
- **Drill Scheduling & Management**: Tools to schedule and manage both physical and virtual drills
- **Real-time Communication**: Mass notifications and two-way communication during emergencies
- **Attendance & Roll-call**: Rapid attendance features for crisis situations
- **Student Progress Monitoring**: Track student engagement and preparedness levels

### For School Administrators
- **Preparedness Dashboard**: Visual representation of institutional readiness with preparedness scores
- **Compliance & Reporting**: Generate reports for government bodies like NDMA
- **Asset & Resource Management**: Digital inventory of emergency resources with maintenance alerts
- **Analytics & Insights**: Comprehensive analytics on drill participation and preparedness metrics
- **Emergency Response Coordination**: Real-time emergency management and response tools

## 🛠️ Technology Stack

### Backend
- **Node.js** with Express.js
- **MongoDB** with Mongoose ODM
- **JWT** for authentication
- **Socket.io** for real-time communication
- **Express Validator** for input validation
- **Helmet** for security
- **Rate Limiting** for API protection

### Frontend
- **Vanilla JavaScript** (ES6+)
- **HTML5** with semantic markup
- **CSS3** with modern features (Grid, Flexbox, Animations)
- **Font Awesome** for icons
- **Google Fonts** (Inter) for typography

### Key Dependencies
```json
{
  "express": "^4.18.2",
  "mongoose": "^7.5.0",
  "bcryptjs": "^2.4.3",
  "jsonwebtoken": "^9.0.2",
  "socket.io": "^4.7.2",
  "cors": "^2.8.5",
  "helmet": "^7.0.0"
}
```

## 📁 Project Structure

```
campus-guardian/
├── models/                 # Database models
│   ├── User.js            # User schema with roles and preferences
│   ├── Institution.js     # Institution schema with facilities and policies
│   ├── Content.js         # Learning content schema
│   └── Drill.js           # Drill management schema
├── routes/                 # API routes
│   ├── auth.js            # Authentication routes
│   ├── users.js           # User management routes
│   ├── content.js         # Content management routes
│   ├── drills.js          # Drill management routes
│   ├── emergency.js       # Emergency management routes
│   └── admin.js           # Administrative routes
├── middleware/             # Custom middleware
│   └── auth.js            # Authentication and authorization middleware
├── public/                 # Frontend files
│   ├── index.html         # Main HTML file
│   ├── styles.css         # CSS styles
│   └── script.js          # JavaScript functionality
├── server.js              # Main server file
├── package.json           # Dependencies and scripts
└── README.md              # Project documentation
```

## 🚀 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- MongoDB (v4.4 or higher)
- npm or yarn

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd campus-guardian
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   ```bash
   cp env.example .env
   ```
   
   Update the `.env` file with your configuration:
   ```env
   MONGODB_URI=mongodb://localhost:27017/campus-guardian
   JWT_SECRET=your-super-secret-jwt-key-here
   PORT=5000
   NODE_ENV=development
   CLIENT_URL=http://localhost:3000
   ```

4. **Start the server**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

5. **Access the application**
   - Frontend: `http://localhost:3000` (if serving static files)
   - Backend API: `http://localhost:5000/api`

## 📚 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `GET /api/auth/me` - Get current user
- `PUT /api/auth/profile` - Update user profile
- `POST /api/auth/change-password` - Change password

### Content Management
- `GET /api/content` - Get learning content with filters
- `GET /api/content/:id` - Get specific content
- `POST /api/content` - Create new content (Teachers/Admins)
- `PUT /api/content/:id` - Update content
- `POST /api/content/:id/complete` - Mark content as completed
- `POST /api/content/:id/rate` - Rate content

### Drill Management
- `GET /api/drills` - Get drills with filters
- `GET /api/drills/:id` - Get specific drill
- `POST /api/drills` - Create new drill (Teachers/Admins)
- `PUT /api/drills/:id` - Update drill
- `POST /api/drills/:id/start` - Start a drill
- `POST /api/drills/:id/complete` - Complete a drill
- `POST /api/drills/:id/participate` - Participate in drill
- `POST /api/drills/:id/feedback` - Submit drill feedback

### Emergency Management
- `GET /api/emergency/contacts` - Get emergency contacts
- `POST /api/emergency/alert` - Send emergency alert
- `POST /api/emergency/status` - Update safety status
- `POST /api/emergency/check-in` - Emergency check-in
- `POST /api/emergency/panic-button` - Trigger panic button

### Administrative
- `GET /api/admin/dashboard` - Get admin dashboard data
- `GET /api/admin/users` - Get users with filters
- `GET /api/admin/analytics` - Get analytics data
- `GET /api/admin/reports` - Generate compliance reports

## 🔐 User Roles and Permissions

### Student
- Access to learning modules and content
- Participate in drills and simulations
- View personal progress and achievements
- Access emergency contacts and tools
- Update personal profile and preferences

### Teacher
- All student permissions
- Create and manage learning content
- Schedule and manage drills
- Monitor student progress
- Send notifications and communications

### Administrator
- All teacher permissions
- Access to administrative dashboard
- User management and bulk actions
- Generate reports and analytics
- Manage institution settings
- Emergency response coordination

## 🎯 Key Features Implementation

### Interactive Learning Modules
- Support for multiple content types (video, interactive, quiz, simulation)
- Regional-specific content based on user location
- Difficulty levels and progress tracking
- Accessibility features (subtitles, screen reader support)

### Gamified Drills
- Virtual Reality and Augmented Reality support
- Scoring system with leaderboards
- Achievement and badge system
- Real-time feedback and progress tracking

### Emergency Management
- Real-time communication system
- Panic button with instant alerts
- Location sharing and check-in features
- Mass notification system
- Emergency contact directory

### Administrative Dashboard
- Comprehensive analytics and reporting
- Compliance tracking and reporting
- Asset and resource management
- User management and bulk operations
- Emergency response coordination

## 🔧 Development

### Running in Development Mode
```bash
npm run dev
```

### Building for Production
```bash
npm run build
```

### Testing
```bash
npm test
```

## 📱 Mobile Responsiveness

The platform is fully responsive and optimized for:
- Desktop computers
- Tablets
- Mobile phones
- Various screen sizes and orientations

## 🔒 Security Features

- JWT-based authentication
- Role-based access control
- Input validation and sanitization
- Rate limiting for API endpoints
- Helmet.js for security headers
- Password hashing with bcrypt

## 🌟 Future Enhancements

- Mobile app development (React Native/Flutter)
- Advanced VR/AR integrations
- AI-powered personalized learning paths
- Integration with external emergency services
- Advanced analytics and machine learning
- Multi-language support
- Offline mode capabilities

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📞 Support

For support and questions:
- Email: support@campusguardian.com
- Documentation: [docs.campusguardian.com](https://docs.campusguardian.com)
- Issues: [GitHub Issues](https://github.com/campusguardian/issues)

## 🙏 Acknowledgments

- NDMA (National Disaster Management Authority) guidelines
- Educational institutions for feedback and requirements
- Open source community for various libraries and tools

