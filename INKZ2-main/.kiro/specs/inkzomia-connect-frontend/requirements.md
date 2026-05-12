# Requirements Document: Inkzomia Connect Frontend

## Introduction

Inkzomia Connect is a web-based tattoo studio booking platform that enables clients to submit design inquiries, preview tattoos on their skin photos, and book appointments through a quote-based system. Studio managers control artist profiles, schedules, quotes, and transactions. The platform emphasizes a consultation-first approach where clients receive custom quotes before confirming bookings with deposit payments.

This requirements document covers the frontend implementation only, focusing on user interfaces, client-side interactions, state management, and integration with existing Supabase backend services.

## Glossary

- **Client**: A customer user who submits inquiries, views quotes, books appointments, and pays deposits
- **Manager**: A studio administrator who manages artists, reviews inquiries, creates quotes, and oversees bookings
- **Artist**: A tattoo artist whose profile, portfolio, and schedule are managed by the Manager (no login access)
- **Inquiry**: A design request submitted by a Client with reference images and details
- **Quote**: A custom price proposal created by the Manager in response to an Inquiry
- **Appointment**: A confirmed booking created after a Client accepts a Quote and pays the deposit
- **Deposit**: A partial payment required to confirm an Appointment
- **Tattoo_Preview**: A visual simulation showing how a tattoo design would look on the Client's skin photo
- **Canvas**: The Fabric.js-based interactive area for tattoo overlay manipulation
- **Warping**: Advanced 3D transformation of tattoo designs to match skin contours
- **Frontend**: The React.js client application
- **Supabase**: The backend-as-a-service providing authentication, database, storage, and realtime features
- **Transaction_Record**: A payment history entry tracking deposits and payments
- **Portfolio**: A collection of tattoo work images associated with an Artist
- **Availability_Slot**: A time period when an Artist is available for appointments
- **Notification**: A system message or SMS alert sent to users
- **Chatbot**: An AI-powered customer service assistant

## Requirements

### Requirement 1: User Authentication System

**User Story:** As a Client or Manager, I want to securely register and log in to the platform, so that I can access role-specific features and my personal data.

#### Acceptance Criteria

1. WHEN a new user visits the signup page, THE Frontend SHALL display registration fields for email, password, full name, phone number, and role selection (Client or Manager)
2. WHEN a user submits valid registration data, THE Frontend SHALL call Supabase Auth to create the account and display a success message
3. WHEN a user submits invalid registration data, THE Frontend SHALL display field-specific validation errors without submitting to Supabase
4. WHEN a registered user enters valid credentials on the login page, THE Frontend SHALL authenticate via Supabase Auth and redirect to the role-appropriate dashboard
5. WHEN a user enters invalid credentials, THE Frontend SHALL display an error message and prevent navigation
6. WHEN an authenticated user's session expires, THE Frontend SHALL redirect to the login page and display a session timeout message
7. THE Frontend SHALL persist authentication state across page refreshes using Supabase session management
8. WHEN a user clicks logout, THE Frontend SHALL clear the session and redirect to the login page

### Requirement 2: Quote-Based Inquiry Submission

**User Story:** As a Client, I want to submit a tattoo design inquiry with reference images and details, so that I can receive a custom quote from the studio.

#### Acceptance Criteria

1. WHEN a Client navigates to the inquiry submission page, THE Frontend SHALL display a form with fields for design description, placement location, size preference, reference image upload, and preferred artist selection
2. WHEN a Client uploads reference images, THE Frontend SHALL validate file types (JPEG, PNG, WebP) and size limits (max 5MB per file, max 5 files)
3. WHEN a Client submits a complete inquiry form, THE Frontend SHALL upload images to Supabase Storage and create an Inquiry record with status "pending"
4. WHEN a Client submits an incomplete inquiry form, THE Frontend SHALL display validation errors for required fields and prevent submission
5. WHEN an Inquiry is successfully submitted, THE Frontend SHALL display a confirmation message with the inquiry reference number and redirect to the Client dashboard
6. THE Frontend SHALL display a list of available Artists with their specialties to help Clients select a preferred artist
7. WHEN a Client has no internet connection during submission, THE Frontend SHALL display a network error message and preserve form data

### Requirement 3: Manager Quote Creation and Management

**User Story:** As a Manager, I want to review inquiries and create custom quotes, so that I can provide accurate pricing to clients before confirming bookings.

#### Acceptance Criteria

1. WHEN a Manager navigates to the inquiries page, THE Frontend SHALL display all pending Inquiries with client details, design descriptions, and reference images
2. WHEN a Manager clicks on an Inquiry, THE Frontend SHALL display the full inquiry details and a quote creation form
3. WHEN a Manager creates a quote, THE Frontend SHALL require fields for quoted price, estimated duration, deposit amount, validity period, and optional notes
4. WHEN a Manager submits a valid quote, THE Frontend SHALL create a Quote record linked to the Inquiry and update the Inquiry status to "quoted"
5. WHEN a Manager submits an invalid quote (missing required fields or invalid amounts), THE Frontend SHALL display validation errors and prevent submission
6. THE Frontend SHALL calculate and display the deposit amount as a percentage of the total quoted price (configurable, default 30%)
7. WHEN a Quote is created, THE Frontend SHALL display a success message and update the inquiries list in real-time
8. WHEN a Manager navigates to the quote management page, THE Frontend SHALL display all Quotes grouped by status (pending, accepted, declined, expired)

### Requirement 4: Client Quote Review and Response

**User Story:** As a Client, I want to view quotes sent by the studio and accept or decline them, so that I can proceed with booking or request modifications.

#### Acceptance Criteria

1. WHEN a Client navigates to the quotes page, THE Frontend SHALL display all Quotes received with status, quoted price, artist name, and validity period
2. WHEN a Client clicks on a Quote, THE Frontend SHALL display full quote details including price breakdown, estimated duration, deposit amount, and manager notes
3. WHEN a Client clicks "Accept Quote", THE Frontend SHALL update the Quote status to "accepted" and redirect to the payment page
4. WHEN a Client clicks "Decline Quote", THE Frontend SHALL display a confirmation dialog and update the Quote status to "declined" upon confirmation
5. WHEN a Quote validity period expires, THE Frontend SHALL display the Quote with status "expired" and disable accept/decline actions
6. THE Frontend SHALL display a countdown timer showing remaining validity period for active Quotes
7. WHEN a Client accepts a Quote, THE Frontend SHALL create a pending Appointment record linked to the Quote

### Requirement 5: Deposit Payment Processing

**User Story:** As a Client, I want to pay the required deposit after accepting a quote, so that I can confirm my appointment booking.

#### Acceptance Criteria

1. WHEN a Client is redirected to the payment page after accepting a Quote, THE Frontend SHALL display the deposit amount, payment methods (GCash, Dragonpay), and appointment summary
2. WHEN a Client selects a payment method, THE Frontend SHALL initialize the payment gateway integration and display the payment interface
3. WHEN a payment is successfully processed, THE Frontend SHALL update the Appointment status to "confirmed", create a Transaction_Record, and redirect to the success page
4. WHEN a payment fails, THE Frontend SHALL display an error message with failure reason and allow the Client to retry
5. WHEN a Client cancels the payment, THE Frontend SHALL return to the quote detail page without updating the Appointment status
6. THE Frontend SHALL display a payment status indicator (processing, success, failed) during the transaction
7. WHEN a payment is confirmed, THE Frontend SHALL display a success page with appointment details, confirmation number, and next steps

### Requirement 6: Tattoo Preview with Basic Overlay

**User Story:** As a Client, I want to upload a photo of my skin and overlay tattoo designs, so that I can visualize how the tattoo would look on my body.

#### Acceptance Criteria

1. WHEN a Client navigates to the tattoo preview page, THE Frontend SHALL display an upload area for skin photos and a design library
2. WHEN a Client uploads a skin photo, THE Frontend SHALL validate the file type (JPEG, PNG) and size (max 10MB) and display it on the Canvas
3. WHEN a Client selects a tattoo design from the library, THE Frontend SHALL load the design image and overlay it on the skin photo
4. WHEN a tattoo design is overlaid, THE Frontend SHALL enable drag-and-drop repositioning on the Canvas
5. WHEN a Client interacts with the overlaid design, THE Frontend SHALL provide controls for rotation, scaling, and opacity adjustment
6. THE Frontend SHALL render all Canvas operations using Fabric.js for smooth performance
7. WHEN a Client saves a preview, THE Frontend SHALL export the Canvas as an image and store it in Supabase Storage linked to the Client's account
8. WHEN a Client resets the Canvas, THE Frontend SHALL remove all overlaid designs and restore the original skin photo

### Requirement 7: Advanced Tattoo Warping

**User Story:** As a Client, I want tattoo designs to automatically adjust to my skin contours, so that I can see a realistic preview of how the tattoo would wrap around my body.

#### Acceptance Criteria

1. WHEN a Client enables warping mode on the preview page, THE Frontend SHALL activate the warping engine using Three.js
2. WHEN warping is enabled, THE Frontend SHALL use OpenCV.js to detect edges and contours in the skin photo
3. WHEN contours are detected, THE Frontend SHALL apply a 3D mesh transformation to the tattoo design to match the detected surface curvature
4. WHEN the warping transformation is applied, THE Frontend SHALL render the warped design in real-time with visual feedback
5. IF edge detection fails or produces insufficient data, THEN THE Frontend SHALL display a warning message and fall back to basic overlay mode
6. THE Frontend SHALL provide a warping intensity slider allowing Clients to adjust the strength of the transformation (0-100%)
7. WHEN a Client saves a warped preview, THE Frontend SHALL export the final rendered image with warping applied
8. WHILE warping is processing, THE Frontend SHALL display a loading indicator and disable Canvas interactions

### Requirement 8: Artist Profile and Portfolio Management

**User Story:** As a Manager, I want to create and manage artist profiles with portfolios, so that clients can view artist work and select their preferred artist.

#### Acceptance Criteria

1. WHEN a Manager navigates to the manage artists page, THE Frontend SHALL display a list of all Artists with their names, specialties, and status (active/inactive)
2. WHEN a Manager clicks "Add Artist", THE Frontend SHALL display a form with fields for name, bio, specialties, contact info, and profile photo
3. WHEN a Manager submits a valid artist form, THE Frontend SHALL upload the profile photo to Supabase Storage and create an Artist record
4. WHEN a Manager edits an Artist profile, THE Frontend SHALL pre-populate the form with existing data and update the record on submission
5. WHEN a Manager uploads portfolio images for an Artist, THE Frontend SHALL validate file types (JPEG, PNG) and upload to Supabase Storage linked to the Artist
6. THE Frontend SHALL display portfolio images in a gallery view with options to reorder, delete, or add new images
7. WHEN a Manager deactivates an Artist, THE Frontend SHALL update the Artist status and hide them from client-facing artist selection lists
8. WHEN a Client views an Artist profile, THE Frontend SHALL display the Artist's bio, specialties, and portfolio gallery in a public-facing layout

### Requirement 9: Artist Availability and Scheduling

**User Story:** As a Manager, I want to set and manage artist availability schedules, so that clients can only book appointments during available time slots.

#### Acceptance Criteria

1. WHEN a Manager navigates to an Artist's schedule page, THE Frontend SHALL display a calendar view showing existing Availability_Slots and booked Appointments
2. WHEN a Manager clicks on a date, THE Frontend SHALL display a form to add Availability_Slots with start time, end time, and recurrence options (one-time, weekly)
3. WHEN a Manager creates an Availability_Slot, THE Frontend SHALL validate that the time range does not overlap with existing slots or appointments
4. WHEN a Manager deletes an Availability_Slot, THE Frontend SHALL display a confirmation dialog and remove the slot upon confirmation
5. THE Frontend SHALL visually distinguish between available slots, booked appointments, and unavailable periods on the calendar
6. WHEN a Client selects an Artist during inquiry submission, THE Frontend SHALL display only the available time slots for that Artist
7. WHEN an Appointment is confirmed, THE Frontend SHALL automatically mark the corresponding Availability_Slot as booked and update the calendar in real-time
8. THE Frontend SHALL display a weekly and monthly calendar view toggle for schedule management

### Requirement 10: Appointment Management Dashboard

**User Story:** As a Manager, I want to view and manage all appointments in a centralized dashboard, so that I can track bookings, reschedule, or cancel appointments.

#### Acceptance Criteria

1. WHEN a Manager navigates to the appointments page, THE Frontend SHALL display all Appointments with client name, artist name, date, time, status, and actions
2. THE Frontend SHALL provide filter options for appointment status (confirmed, completed, cancelled, no-show) and date range
3. WHEN a Manager clicks on an Appointment, THE Frontend SHALL display full appointment details including client contact, design reference, quote details, and transaction history
4. WHEN a Manager reschedules an Appointment, THE Frontend SHALL display available time slots and update the Appointment record upon confirmation
5. WHEN a Manager cancels an Appointment, THE Frontend SHALL display a confirmation dialog with cancellation reason field and update the status to "cancelled"
6. THE Frontend SHALL display upcoming appointments in chronological order with visual indicators for appointments within 24 hours
7. WHEN an Appointment status changes, THE Frontend SHALL update the display in real-time using Supabase Realtime subscriptions
8. THE Frontend SHALL provide an export option to download appointment data as CSV for external processing

### Requirement 11: Client Booking History

**User Story:** As a Client, I want to view my past and upcoming appointments, so that I can track my booking history and manage future appointments.

#### Acceptance Criteria

1. WHEN a Client navigates to the booking history page, THE Frontend SHALL display all Appointments associated with the Client's account
2. THE Frontend SHALL separate appointments into "Upcoming" and "Past" sections based on the appointment date
3. WHEN a Client clicks on an Appointment, THE Frontend SHALL display full details including artist info, design reference, quote, payment status, and appointment date
4. THE Frontend SHALL display appointment status with visual indicators (confirmed, completed, cancelled)
5. WHEN a Client has no appointments, THE Frontend SHALL display an empty state with a call-to-action to submit a new inquiry
6. THE Frontend SHALL allow Clients to download appointment confirmation details as a PDF
7. WHEN an Appointment is within 24 hours, THE Frontend SHALL display a prominent reminder banner on the Client dashboard

### Requirement 12: SMS Notification System

**User Story:** As a Client, I want to receive SMS reminders 24 hours before my appointment, so that I don't forget my scheduled booking.

#### Acceptance Criteria

1. WHEN an Appointment is confirmed, THE Frontend SHALL store the Client's phone number for notification purposes
2. THE Frontend SHALL display a notification preferences section in the Client profile where SMS notifications can be enabled or disabled
3. WHEN a Client updates their phone number, THE Frontend SHALL validate the format and update the user profile
4. THE Frontend SHALL display a notification history showing all SMS messages sent to the Client
5. WHEN a Manager views an Appointment, THE Frontend SHALL display whether the 24-hour reminder SMS was sent and delivery status
6. IF an SMS delivery fails, THE Frontend SHALL display a warning indicator on the Appointment detail page
7. THE Frontend SHALL provide a manual "Send Reminder" button for Managers to trigger SMS notifications on demand

### Requirement 13: Transaction Records and Payment History

**User Story:** As a Manager, I want to view all transaction records and payment history, so that I can track revenue and reconcile payments.

#### Acceptance Criteria

1. WHEN a Manager navigates to the transactions page, THE Frontend SHALL display all Transaction_Records with date, client name, amount, payment method, and status
2. THE Frontend SHALL provide filter options for date range, payment method (GCash, Dragonpay), and transaction status (completed, pending, failed)
3. WHEN a Manager clicks on a Transaction_Record, THE Frontend SHALL display full details including associated Appointment, Quote, and payment gateway reference
4. THE Frontend SHALL calculate and display total revenue for the selected date range
5. THE Frontend SHALL provide an export option to download transaction data as CSV for accounting purposes
6. WHEN a Client views their profile, THE Frontend SHALL display their personal transaction history with payment dates and amounts
7. THE Frontend SHALL display payment status indicators (completed, pending, failed, refunded) with appropriate visual styling

### Requirement 14: Admin Reports and Analytics

**User Story:** As a Manager, I want to view business analytics and reports, so that I can make informed decisions about studio operations.

#### Acceptance Criteria

1. WHEN a Manager navigates to the reports page, THE Frontend SHALL display summary cards for total revenue, total appointments, conversion rate, and no-show rate
2. THE Frontend SHALL render a revenue chart showing income trends over time using Recharts
3. THE Frontend SHALL render an appointment volume chart showing booking trends by week or month
4. THE Frontend SHALL render a conversion rate chart showing the ratio of inquiries to confirmed appointments
5. THE Frontend SHALL render a no-show chart tracking missed appointments by artist and time period
6. THE Frontend SHALL provide date range filters (last 7 days, last 30 days, last 90 days, custom range) for all charts
7. WHEN a Manager changes the date range, THE Frontend SHALL fetch updated data from Supabase and re-render all charts
8. THE Frontend SHALL display loading states while fetching report data and error messages if data retrieval fails

### Requirement 15: AI Customer Service Chatbot

**User Story:** As a Client, I want to interact with an AI chatbot for common questions, so that I can get immediate assistance without waiting for staff.

#### Acceptance Criteria

1. WHEN a Client visits any page on the platform, THE Frontend SHALL display a floating chat toggle button in the bottom-right corner
2. WHEN a Client clicks the chat toggle button, THE Frontend SHALL open a chat widget with a welcome message
3. WHEN a Client types a message and sends it, THE Frontend SHALL display the message in the chat history and send it to the chatbot API
4. WHEN the chatbot API responds, THE Frontend SHALL display the response message in the chat history with appropriate styling
5. THE Frontend SHALL display typing indicators while waiting for chatbot responses
6. THE Frontend SHALL maintain chat history during the session and clear it when the widget is closed
7. WHEN a Client asks about common topics (pricing, booking process, studio location), THE Frontend SHALL receive and display relevant automated responses
8. THE Frontend SHALL provide quick action buttons for common queries (e.g., "How do I book?", "What are your rates?", "View artists")

### Requirement 16: Design Library Management

**User Story:** As a Manager, I want to upload and organize tattoo designs in a library, so that clients can browse and select designs for their previews.

#### Acceptance Criteria

1. WHEN a Manager navigates to the design library management page, THE Frontend SHALL display all uploaded tattoo designs in a grid layout
2. WHEN a Manager uploads new designs, THE Frontend SHALL validate file types (PNG with transparency preferred, JPEG, SVG) and upload to Supabase Storage
3. WHEN a Manager uploads a design, THE Frontend SHALL require fields for design name, category (traditional, realism, geometric, etc.), and tags
4. THE Frontend SHALL provide search and filter options by category and tags for design discovery
5. WHEN a Manager deletes a design, THE Frontend SHALL display a confirmation dialog and remove the design from storage upon confirmation
6. WHEN a Client browses the design library on the preview page, THE Frontend SHALL display designs in a searchable, filterable grid
7. THE Frontend SHALL display design thumbnails with lazy loading for performance optimization
8. WHEN a Client clicks on a design thumbnail, THE Frontend SHALL load the full-resolution image for Canvas overlay

### Requirement 17: Responsive Mobile Layout

**User Story:** As a Client or Manager, I want to access the platform on mobile devices, so that I can manage bookings and inquiries on the go.

#### Acceptance Criteria

1. WHEN a user accesses the platform on a mobile device (screen width < 768px), THE Frontend SHALL render a mobile-optimized layout
2. THE Frontend SHALL use responsive Tailwind CSS classes to adapt component layouts for mobile, tablet, and desktop viewports
3. WHEN a mobile user navigates the platform, THE Frontend SHALL display a collapsible hamburger menu for navigation
4. THE Frontend SHALL ensure all interactive elements (buttons, form fields, links) have touch-friendly sizes (minimum 44x44px)
5. WHEN a mobile user uploads images, THE Frontend SHALL support native mobile file pickers and camera access
6. THE Frontend SHALL optimize image loading and Canvas rendering for mobile performance
7. WHEN a mobile user interacts with the tattoo preview Canvas, THE Frontend SHALL support touch gestures (pinch-to-zoom, drag, rotate)
8. THE Frontend SHALL maintain functionality parity between mobile and desktop views with appropriate UI adaptations

### Requirement 18: Real-time Notification System

**User Story:** As a Client or Manager, I want to receive real-time notifications for important events, so that I stay informed about booking updates.

#### Acceptance Criteria

1. WHEN a user logs in, THE Frontend SHALL establish a Supabase Realtime connection to subscribe to notification events
2. WHEN a new notification is received, THE Frontend SHALL display a toast message with the notification content
3. WHEN a user clicks the notification bell icon, THE Frontend SHALL display a dropdown list of recent notifications
4. THE Frontend SHALL display unread notification count as a badge on the notification bell icon
5. WHEN a user clicks on a notification, THE Frontend SHALL mark it as read and navigate to the relevant page (e.g., quote detail, appointment detail)
6. THE Frontend SHALL store notifications in local state and sync with Supabase database for persistence
7. WHEN a Manager creates a Quote, THE Frontend SHALL send a real-time notification to the associated Client
8. WHEN a Client accepts a Quote, THE Frontend SHALL send a real-time notification to all Managers

### Requirement 19: User Profile Management

**User Story:** As a Client or Manager, I want to view and update my profile information, so that I can keep my contact details and preferences current.

#### Acceptance Criteria

1. WHEN a user navigates to the profile page, THE Frontend SHALL display current profile information including name, email, phone number, and profile photo
2. WHEN a user updates profile fields, THE Frontend SHALL validate the input and display field-specific errors for invalid data
3. WHEN a user submits valid profile updates, THE Frontend SHALL update the user record in Supabase and display a success message
4. WHEN a user uploads a new profile photo, THE Frontend SHALL validate file type (JPEG, PNG) and size (max 2MB) and upload to Supabase Storage
5. THE Frontend SHALL display a password change section with fields for current password, new password, and confirm password
6. WHEN a user changes their password, THE Frontend SHALL validate password strength (minimum 8 characters, mix of letters and numbers) and update via Supabase Auth
7. THE Frontend SHALL display notification preferences with toggles for SMS notifications and email notifications
8. WHEN a user updates notification preferences, THE Frontend SHALL save the settings to the user profile

### Requirement 20: Error Handling and Loading States

**User Story:** As a user, I want clear feedback when operations are processing or errors occur, so that I understand the system state and can take appropriate action.

#### Acceptance Criteria

1. WHEN any asynchronous operation is in progress, THE Frontend SHALL display a loading spinner or skeleton screen
2. WHEN a network request fails, THE Frontend SHALL display an error toast with a user-friendly message and retry option
3. WHEN a form submission fails due to validation errors, THE Frontend SHALL display inline error messages next to the relevant fields
4. WHEN a user loses internet connectivity, THE Frontend SHALL display a persistent banner indicating offline status
5. WHEN internet connectivity is restored, THE Frontend SHALL automatically retry failed requests and dismiss the offline banner
6. THE Frontend SHALL implement error boundaries to catch and display React component errors gracefully
7. WHEN a critical error occurs, THE Frontend SHALL display an error page with a message and option to return to the dashboard
8. THE Frontend SHALL log client-side errors to the browser console for debugging purposes

### Requirement 21: Accessibility Compliance

**User Story:** As a user with disabilities, I want the platform to be accessible, so that I can use all features with assistive technologies.

#### Acceptance Criteria

1. THE Frontend SHALL use semantic HTML elements (header, nav, main, footer, article, section) for proper document structure
2. THE Frontend SHALL provide alt text for all images and aria-labels for icon-only buttons
3. THE Frontend SHALL ensure all interactive elements are keyboard accessible with visible focus indicators
4. THE Frontend SHALL maintain a logical tab order throughout all pages
5. THE Frontend SHALL use sufficient color contrast ratios (WCAG AA standard: 4.5:1 for normal text, 3:1 for large text)
6. THE Frontend SHALL provide skip-to-content links for keyboard navigation
7. THE Frontend SHALL ensure form fields have associated labels and error messages are announced to screen readers
8. THE Frontend SHALL test all interactive components with keyboard-only navigation and screen reader compatibility

### Requirement 22: Performance Optimization

**User Story:** As a user, I want the platform to load quickly and respond smoothly, so that I have a seamless experience.

#### Acceptance Criteria

1. THE Frontend SHALL implement code splitting to load only necessary JavaScript for each route
2. THE Frontend SHALL lazy load images using native loading="lazy" attribute or intersection observer
3. THE Frontend SHALL implement virtual scrolling for long lists (appointments, transactions, designs) to improve rendering performance
4. THE Frontend SHALL cache Supabase query results using React Query or similar caching strategy
5. THE Frontend SHALL optimize Canvas rendering by debouncing frequent operations (drag, scale, rotate)
6. THE Frontend SHALL compress and optimize all static assets (images, fonts) during the build process
7. WHEN the initial page loads, THE Frontend SHALL achieve a Lighthouse performance score of at least 80
8. THE Frontend SHALL implement service worker caching for offline access to previously visited pages

### Requirement 23: Security Best Practices

**User Story:** As a user, I want my data to be secure, so that my personal information and payment details are protected.

#### Acceptance Criteria

1. THE Frontend SHALL never store sensitive data (passwords, payment tokens) in localStorage or sessionStorage
2. THE Frontend SHALL use Supabase Row Level Security (RLS) policies to ensure users can only access their own data
3. THE Frontend SHALL validate all user inputs on the client side before sending to Supabase
4. THE Frontend SHALL sanitize user-generated content to prevent XSS attacks when rendering HTML
5. THE Frontend SHALL use HTTPS for all network requests and enforce secure cookie settings
6. THE Frontend SHALL implement CSRF protection for state-changing operations
7. THE Frontend SHALL expire authentication sessions after 24 hours of inactivity
8. THE Frontend SHALL mask sensitive information (phone numbers, email addresses) in public-facing displays

### Requirement 24: Quote Pipeline Visualization

**User Story:** As a Manager, I want to visualize the quote pipeline from inquiry to confirmed booking, so that I can track conversion progress.

#### Acceptance Criteria

1. WHEN a Manager navigates to the quote pipeline page, THE Frontend SHALL display a Kanban-style board with columns for each stage (Inquiry, Quoted, Accepted, Paid, Confirmed)
2. THE Frontend SHALL display Quote cards in the appropriate column based on their current status
3. WHEN a Manager drags a Quote card to a different column, THE Frontend SHALL update the Quote status accordingly
4. THE Frontend SHALL display the count of Quotes in each pipeline stage
5. THE Frontend SHALL provide filter options by date range, artist, and client
6. WHEN a Manager clicks on a Quote card, THE Frontend SHALL display a modal with full quote details and action buttons
7. THE Frontend SHALL calculate and display conversion metrics (inquiry-to-quote rate, quote-to-booking rate)
8. THE Frontend SHALL update the pipeline in real-time when Quotes are created or status changes occur

### Requirement 25: Multi-language Support Preparation

**User Story:** As a developer, I want the frontend to be prepared for multi-language support, so that future internationalization is straightforward.

#### Acceptance Criteria

1. THE Frontend SHALL extract all user-facing text strings into a centralized constants file or i18n configuration
2. THE Frontend SHALL use a consistent pattern for rendering text (e.g., t('key') function or constant references)
3. THE Frontend SHALL avoid hardcoded text strings in JSX components
4. THE Frontend SHALL format dates and numbers using locale-aware formatting functions
5. THE Frontend SHALL structure the codebase to accommodate future integration of i18n libraries (react-i18next, react-intl)
6. THE Frontend SHALL use flexible layouts that accommodate text expansion for different languages
7. THE Frontend SHALL document the text extraction pattern in the project README for future contributors

