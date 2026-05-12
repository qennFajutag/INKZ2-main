# Inkzomia Connect - Standalone HTML Pages

These are standalone HTML pages that you can open directly in your browser without needing to run npm or any development server!

## 📄 Available Pages

1. **landing.html** - Homepage with hero section, features, gallery, and call-to-action
2. **login.html** - Login page with email/password authentication
3. **signup.html** - Registration page with full form validation

## 🚀 How to View

### Option 1: Double-Click (Easiest)
Simply double-click any HTML file and it will open in your default browser.

### Option 2: Right-Click
1. Right-click on any HTML file
2. Select "Open with"
3. Choose your preferred browser (Chrome, Firefox, Edge, etc.)

### Option 3: Drag and Drop
Drag any HTML file into an open browser window.

### Option 4: File Path
Copy the full file path and paste it into your browser's address bar:
```
file:///C:/Users/fajut/Inkzomia_CAPSTONE/public/landing.html
file:///C:/Users/fajut/Inkzomia_CAPSTONE/public/login.html
file:///C:/Users/fajut/Inkzomia_CAPSTONE/public/signup.html
```

## ✨ Features

### Landing Page (landing.html)
- Beautiful gradient hero section
- 6 feature cards highlighting platform benefits
- Gallery section with 6 placeholder tattoo designs
- "How It Works" 4-step process
- Call-to-action sections
- Responsive mobile-friendly design
- Working navigation menu

### Login Page (login.html)
- Email and password fields
- Show/hide password toggle
- Form validation
- "Forgot password" link
- Link to signup page
- Responsive design

### Signup Page (signup.html)
- Full registration form (Name, Email, Phone, Password, Confirm Password)
- Role selection (Client or Studio Manager)
- Philippine phone number validation
- Strong password requirements
- Show/hide password toggles
- Real-time form validation
- Link to login page
- Responsive design

## 🎨 Design Features

- **Tailwind CSS** - Using CDN for styling (no installation needed)
- **Purple & Pink Gradient** - Matching tattoo studio aesthetic
- **Fully Responsive** - Works on mobile, tablet, and desktop
- **Interactive Elements** - Hover effects, transitions, and animations
- **Form Validation** - Client-side validation with error messages

## 📝 Notes

- These pages use **Tailwind CSS CDN** so they work without any build process
- Form submissions show alerts (backend integration needed for real functionality)
- Gallery images use gradient placeholders (replace with actual tattoo photos)
- All pages are interconnected with working navigation links

## 🔗 Navigation Flow

```
landing.html
    ├── Login → login.html
    ├── Sign Up → signup.html
    └── Get Started → signup.html

login.html
    ├── Back to Home → landing.html
    └── Create Account → signup.html

signup.html
    ├── Back to Home → landing.html
    └── Sign In → login.html
```

## 🎯 Next Steps

To integrate with your React app:
1. The React components are already created in `src/pages/`
2. Run `npm install` and `npm run dev` to use the full React version
3. These HTML files are for quick preview only

## 💡 Tips

- Open the browser's Developer Tools (F12) to see the responsive design
- Try resizing the browser window to see mobile/tablet layouts
- Test the form validation by submitting empty or invalid data
- Click the eye icons to show/hide passwords

Enjoy exploring your Inkzomia Connect frontend! 🎨✨
