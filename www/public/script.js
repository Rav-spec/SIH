// Campus Guardian Frontend JavaScript

// API Configuration
const API_BASE_URL = 'http://localhost:5000/api';

// Global State
let currentUser = null;
let authToken = localStorage.getItem('authToken');

// DOM Elements
const navMenu = document.getElementById('navMenu');
const navToggle = document.getElementById('navToggle');
const loginBtn = document.getElementById('loginBtn');
const registerBtn = document.getElementById('registerBtn');
const loginModal = document.getElementById('loginModal');
const registerModal = document.getElementById('registerModal');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const switchToLogin = document.getElementById('switchToLogin');
const switchToRegister = document.getElementById('switchToRegister');

// Initialize App
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    checkAuthStatus();
    smoothScroll();
    registerServiceWorker();
});

// Event Listeners
function initializeEventListeners() {
    // Navigation
    navToggle.addEventListener('click', toggleMobileMenu);
    
    // Auth buttons
    loginBtn.addEventListener('click', () => openModal('loginModal'));
    registerBtn.addEventListener('click', () => openModal('registerModal'));
    
    // Modal controls
    document.querySelectorAll('.close').forEach(closeBtn => {
        closeBtn.addEventListener('click', closeModals);
    });
    
    // Switch between login/register
    switchToLogin.addEventListener('click', (e) => {
        e.preventDefault();
        closeModals();
        openModal('loginModal');
    });
    
    switchToRegister.addEventListener('click', (e) => {
        e.preventDefault();
        closeModals();
        openModal('registerModal');
    });
    
    // Form submissions
    loginForm.addEventListener('submit', handleLogin);
    registerForm.addEventListener('submit', handleRegister);
    
    // Close modals when clicking outside
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            closeModals();
        }
    });
    
    // Navigation links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = link.getAttribute('href').substring(1);
            scrollToSection(targetId);
            updateActiveNavLink(link);
        });
    });
    
    // Get started button
    document.getElementById('getStartedBtn').addEventListener('click', () => {
        openModal('registerModal');
    });
    
    // Learn more button
    document.getElementById('learnMoreBtn').addEventListener('click', () => {
        scrollToSection('features');
    });
}

// Mobile Menu Toggle
function toggleMobileMenu() {
    navMenu.classList.toggle('active');
    navToggle.classList.toggle('active');
}

// Modal Functions
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

function closeModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.style.display = 'none';
    });
    document.body.style.overflow = 'auto';
}

// Authentication Functions
async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(loginForm);
    const loginData = {
        email: formData.get('email'),
        password: formData.get('password')
    };
    
    try {
        showLoading(loginForm);
        
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(loginData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            closeModals();
            updateUIForLoggedInUser();
            showNotification('Login successful!', 'success');
        } else {
            showNotification(data.message || 'Login failed', 'error');
        }
    } catch (error) {
        console.error('Login error:', error);
        showNotification('Network error. Please try again.', 'error');
    } finally {
        hideLoading(loginForm);
    }
}

async function handleRegister(e) {
    e.preventDefault();
    
    const formData = new FormData(registerForm);
    const registerData = {
        firstName: formData.get('firstName'),
        lastName: formData.get('lastName'),
        email: formData.get('email'),
        password: formData.get('password'),
        role: formData.get('role'),
        institutionCode: formData.get('institutionCode'),
        region: formData.get('region')
    };
    
    try {
        showLoading(registerForm);
        
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(registerData)
        });
        
        const data = await response.json();
        
        if (response.ok) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            
            closeModals();
            updateUIForLoggedInUser();
            showNotification('Registration successful!', 'success');
        } else {
            showNotification(data.message || 'Registration failed', 'error');
        }
    } catch (error) {
        console.error('Registration error:', error);
        showNotification('Network error. Please try again.', 'error');
    } finally {
        hideLoading(registerForm);
    }
}

// Check Authentication Status
function checkAuthStatus() {
    if (authToken) {
        currentUser = JSON.parse(localStorage.getItem('currentUser'));
        updateUIForLoggedInUser();
    }
}

// Update UI for Logged In User
function updateUIForLoggedInUser() {
    if (currentUser) {
        // Update navigation
        const navAuth = document.querySelector('.nav-auth');
        navAuth.innerHTML = `
            <div class="user-menu">
                <span>Welcome, ${currentUser.firstName}!</span>
                <div class="user-dropdown">
                    <button class="btn btn-outline" onclick="logout()">Logout</button>
                </div>
            </div>
        `;
        
        // Show role-specific content
        showRoleSpecificContent();
    }
}

// Show Role-Specific Content
function showRoleSpecificContent() {
    if (!currentUser) return;
    
    const role = currentUser.role;
    
    // Add role-specific navigation items
    const navMenu = document.getElementById('navMenu');
    const existingRoleLinks = navMenu.querySelectorAll('.role-specific');
    existingRoleLinks.forEach(link => link.remove());
    
    if (role === 'student') {
        addNavLink(navMenu, 'My Progress', '#progress', 'role-specific');
        addNavLink(navMenu, 'Leaderboard', '#leaderboard', 'role-specific');
    } else if (role === 'teacher' || role === 'administrator') {
        addNavLink(navMenu, 'Create Content', '#create-content', 'role-specific');
        addNavLink(navMenu, 'Manage Drills', '#manage-drills', 'role-specific');
        addNavLink(navMenu, 'Analytics', '#analytics', 'role-specific');
    }
    
    if (role === 'administrator') {
        addNavLink(navMenu, 'Admin Panel', '#admin', 'role-specific');
    }
}

// Add Navigation Link
function addNavLink(container, text, href, className = '') {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = text;
    link.className = `nav-link ${className}`;
    link.addEventListener('click', (e) => {
        e.preventDefault();
        scrollToSection(href.substring(1));
        updateActiveNavLink(link);
    });
    container.appendChild(link);
}

// Logout Function
function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    
    // Reset navigation
    const navAuth = document.querySelector('.nav-auth');
    navAuth.innerHTML = `
        <button class="btn btn-outline" id="loginBtn">Login</button>
        <button class="btn btn-primary" id="registerBtn">Register</button>
    `;
    
    // Re-initialize auth buttons
    document.getElementById('loginBtn').addEventListener('click', () => openModal('loginModal'));
    document.getElementById('registerBtn').addEventListener('click', () => openModal('registerModal'));
    
    showNotification('Logged out successfully', 'success');
}

// Smooth Scrolling
function smoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
}

// Scroll to Section
function scrollToSection(sectionId) {
    const section = document.getElementById(sectionId);
    if (section) {
        const offsetTop = section.offsetTop - 70; // Account for fixed navbar
        window.scrollTo({
            top: offsetTop,
            behavior: 'smooth'
        });
    }
}

// Update Active Navigation Link
function updateActiveNavLink(activeLink) {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    activeLink.classList.add('active');
}

// Loading States
function showLoading(form) {
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    submitBtn.textContent = 'Loading...';
    submitBtn.disabled = true;
    submitBtn.setAttribute('data-original-text', originalText);
}

function hideLoading(form) {
    const submitBtn = form.querySelector('button[type="submit"]');
    const originalText = submitBtn.getAttribute('data-original-text');
    submitBtn.textContent = originalText;
    submitBtn.disabled = false;
}

// Notification System
function showNotification(message, type = 'info') {
    // Remove existing notifications
    const existingNotifications = document.querySelectorAll('.notification');
    existingNotifications.forEach(notification => notification.remove());
    
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="fas fa-${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    // Add styles
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: ${getNotificationColor(type)};
        color: white;
        padding: 15px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 3000;
        display: flex;
        align-items: center;
        gap: 10px;
        max-width: 400px;
        animation: slideInRight 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

function getNotificationIcon(type) {
    const icons = {
        success: 'check-circle',
        error: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    return icons[type] || 'info-circle';
}

function getNotificationColor(type) {
    const colors = {
        success: '#10b981',
        error: '#ef4444',
        warning: '#f59e0b',
        info: '#3b82f6'
    };
    return colors[type] || '#3b82f6';
}

// API Helper Functions
async function apiCall(endpoint, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...(authToken && { 'Authorization': `Bearer ${authToken}` })
        }
    };
    
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...defaultOptions,
        ...options,
        headers: {
            ...defaultOptions.headers,
            ...options.headers
        }
    });
    
    if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'API request failed');
    }
    
    return response.json();
}

// Content Management Functions
async function loadContent() {
    try {
        const content = await apiCall('/content');
        displayContent(content.contents);
    } catch (error) {
        console.error('Error loading content:', error);
        showNotification('Failed to load content', 'error');
    }
}

function displayContent(contents) {
    // This would be implemented to display content in the learning section
    console.log('Content loaded:', contents);
}

// Drill Management Functions
async function loadDrills() {
    try {
        const drills = await apiCall('/drills');
        displayDrills(drills.drills);
    } catch (error) {
        console.error('Error loading drills:', error);
        showNotification('Failed to load drills', 'error');
    }
}

function displayDrills(drills) {
    // This would be implemented to display drills
    console.log('Drills loaded:', drills);
}

// Emergency Functions
function showEmergencyPanel() {
    if (!currentUser) {
        showNotification('Please login to access emergency features', 'warning');
        return;
    }
    
    // Show emergency panel with quick actions
    const emergencyPanel = document.createElement('div');
    emergencyPanel.className = 'emergency-panel';
    emergencyPanel.innerHTML = `
        <div class="emergency-panel-content">
            <h3>Emergency Actions</h3>
            <div class="emergency-buttons">
                <button class="btn btn-danger" onclick="triggerPanicButton()">
                    <i class="fas fa-exclamation-triangle"></i>
                    Panic Button
                </button>
                <button class="btn btn-warning" onclick="checkIn()">
                    <i class="fas fa-map-marker-alt"></i>
                    Check In
                </button>
                <button class="btn btn-info" onclick="showEmergencyContacts()">
                    <i class="fas fa-phone"></i>
                    Emergency Contacts
                </button>
            </div>
            <button class="btn btn-outline" onclick="closeEmergencyPanel()">Close</button>
        </div>
    `;
    
    emergencyPanel.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.8);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 4000;
    `;
    
    document.body.appendChild(emergencyPanel);
}

function closeEmergencyPanel() {
    const panel = document.querySelector('.emergency-panel');
    if (panel) {
        panel.remove();
    }
}

async function triggerPanicButton() {
    try {
        await apiCall('/emergency/panic-button', {
            method: 'POST',
            body: JSON.stringify({
                location: 'Current Location',
                message: 'Emergency assistance needed'
            })
        });
        showNotification('Panic alert sent! Help is on the way.', 'success');
        closeEmergencyPanel();
    } catch (error) {
        console.error('Panic button error:', error);
        showNotification('Failed to send panic alert', 'error');
    }
}

async function checkIn() {
    try {
        await apiCall('/emergency/check-in', {
            method: 'POST',
            body: JSON.stringify({
                location: 'Current Location',
                message: 'Safe and accounted for'
            })
        });
        showNotification('Check-in successful', 'success');
        closeEmergencyPanel();
    } catch (error) {
        console.error('Check-in error:', error);
        showNotification('Failed to check in', 'error');
    }
}

async function showEmergencyContacts() {
    try {
        const contacts = await apiCall('/emergency/contacts');
        displayEmergencyContacts(contacts.contacts);
    } catch (error) {
        console.error('Error loading emergency contacts:', error);
        showNotification('Failed to load emergency contacts', 'error');
    }
}

function displayEmergencyContacts(contacts) {
    // This would display emergency contacts in a modal or panel
    console.log('Emergency contacts:', contacts);
}

// Add CSS for notifications and emergency panel
const additionalStyles = `
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    .notification-content {
        display: flex;
        align-items: center;
        gap: 10px;
    }
    
    .notification-close {
        background: none;
        border: none;
        color: white;
        cursor: pointer;
        padding: 5px;
    }
    
    .emergency-panel-content {
        background: white;
        padding: 30px;
        border-radius: 16px;
        text-align: center;
        max-width: 400px;
        width: 90%;
    }
    
    .emergency-buttons {
        display: flex;
        flex-direction: column;
        gap: 15px;
        margin: 20px 0;
    }
    
    .btn-danger {
        background: #dc2626;
        color: white;
    }
    
    .btn-warning {
        background: #f59e0b;
        color: white;
    }
    
    .btn-info {
        background: #3b82f6;
        color: white;
    }
    
    .user-menu {
        display: flex;
        align-items: center;
        gap: 15px;
    }
    
    .user-dropdown {
        position: relative;
    }
`;

// Inject additional styles
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);

// PWA: Register Service Worker
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js')
                .then(reg => {
                    console.log('Service worker registered', reg.scope);
                })
                .catch(err => console.warn('SW registration failed', err));
        });
    }
}
