import { lazy, Suspense, useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'

// Layout
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'

import HomePage from './pages/home/HomePage'
import { watchAvailability } from './services/availability'
const GoogleAuthLayout = lazy(() => import('./pages/auth/GoogleAuthLayout'))
const LoginPage = lazy(() => import('./pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'))
const ChatPage = lazy(() => import('./pages/messages/ChatPage'))
const MessagesInbox = lazy(() => import('./pages/messages/MessagesInbox'))
const ProductsPage = lazy(() => import('./pages/marketplace/ProductsPage'))
const ProductDetailsPage = lazy(() => import('./pages/marketplace/ProductDetailsPage'))
const MidaPage = lazy(() => import('./pages/marketplace/MidaPage'))
// Parked launch modules. Their implementations remain untouched in source.
const CoursesPage = lazy(() => import('./pages/marketplace/CoursesPage'))
const CourseDetailsPage = lazy(() => import('./pages/marketplace/CourseDetailsPage'))
const ServicesPage = lazy(() => import('./pages/marketplace/ServicesPage'))
const ServiceDetailsPage = lazy(() => import('./pages/marketplace/ServiceDetailsPage'))
// const DigitalPage = lazy(() => import('./pages/marketplace/DigitalPage'))
// const DigitalDetailsPage = lazy(() => import('./pages/marketplace/DigitalDetailsPage'))
const FindItPage = lazy(() => import('./pages/marketplace/FindItPage'))
const CartPage = lazy(() => import('./pages/buyer/CartPage'))
const FavoritesPage = lazy(() => import('./pages/buyer/FavoritesPage'))
const CheckoutPage = lazy(() => import('./pages/buyer/CheckoutPage'))
const BuyerHome = lazy(() => import('./pages/buyer/BuyerHome'))
const OrdersPage = lazy(() => import('./pages/buyer/OrdersPage'))
const OrderDetailsPage = lazy(() => import('./pages/buyer/OrderDetailsPage'))
// const MyPurchasesPage = lazy(() => import('./pages/buyer/MyPurchasesPage'))
const FindItDashboardPage = lazy(() => import('./pages/buyer/FindItDashboardPage'))
const SellerTypePage = lazy(() => import('./pages/seller/SellerTypePage'))
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'))
const PublicProfilePage = lazy(() => import('./pages/profile/PublicProfilePage'))
const Alerts = lazy(() => import('./components/notifications/Alerts'))
const SearchPage = lazy(() => import('./pages/search/SearchPage'))
const PaymentSuccess = lazy(() => import('./pages/PaymentSuccess'))
const PaymentFailed = lazy(() => import('./pages/PaymentFailed'))
const SellerOrders = lazy(() => import('./pages/seller/dashboard/Orders'))
const SellerDisputes = lazy(() => import('./pages/seller/dashboard/Disputes'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const CODReconciliation = lazy(() => import('./pages/admin/CODReconciliation'))
const ServiceReconciliationPage = lazy(() => import('./pages/admin/ServiceReconciliationPage'))
const CourseReconciliationPage = lazy(() => import('./pages/admin/CourseReconciliationPage'))
const CODDisputesPage = lazy(() => import('./pages/admin/CODDisputesPage'))
const OperationsTeamPage = lazy(() => import('./pages/admin/OperationsTeamPage'))
const ProductReportsPage = lazy(() => import('./pages/admin/ProductReportsPage'))
const ErrorTrackingPage = lazy(() => import('./pages/admin/ErrorTrackingPage'))
const CODOperationsDesk = lazy(() => import('./pages/operations/CODOperationsDesk'))
const PackagesManager = lazy(() => import('./pages/seller/services/PackagesManager'))
const LessonsManager = lazy(() => import('./pages/seller/courses/LessonsManager'))
const DashboardLayout = lazy(() => import('./pages/seller/dashboard/DashboardLayout'))
const Overview = lazy(() => import('./pages/seller/dashboard/Overview'))
const ProductsDashboard = lazy(() => import('./pages/seller/products/ProductsDashboard'))
const AddProduct = lazy(() => import('./pages/seller/products/AddProduct'))
const EditProduct = lazy(() => import('./pages/seller/products/EditProduct'))
const MidaDashboard = lazy(() => import('./pages/seller/mida/MidaDashboard'))
const AddMidaListing = lazy(() => import('./pages/seller/mida/AddMidaListing'))
const CoursesDashboard = lazy(() => import('./pages/seller/courses/CoursesDashboard'))
const AddCourse = lazy(() => import('./pages/seller/courses/AddCourse'))
const EditCourse = lazy(() => import('./pages/seller/courses/EditCourse'))
const ServicesDashboard = lazy(() => import('./pages/seller/services/ServicesDashboard'))
const AddService = lazy(() => import('./pages/seller/services/AddService'))
const EditService = lazy(() => import('./pages/seller/services/EditService'))
const ServiceProfile = lazy(() => import('./pages/seller/services/ServiceProfile'))
const ServicePayoutProfile = lazy(() => import('./pages/seller/services/ServicePayoutProfile'))
const ServiceRequestsPage = lazy(() => import('./pages/buyer/ServiceRequestsPage'))
const ServiceWorkroomPage = lazy(() => import('./pages/services/ServiceWorkroomPage'))
// const DigitalDashboard = lazy(() => import('./pages/seller/digital/DigitalDashboard'))
// const AddDigitalProduct = lazy(() => import('./pages/seller/digital/AddDigitalProduct'))
// const EditDigitalProduct = lazy(() => import('./pages/seller/digital/EditDigitalProduct'))
const SellerFindItPage = lazy(() => import('./pages/seller/findit/SellerFindItPage'))
const Settings = lazy(() => import('./pages/seller/dashboard/Settings'))
const Wallet = lazy(() => import('./pages/seller/dashboard/Wallet'))
const SellerOffers = lazy(() => import('./pages/seller/dashboard/Offers'))
const SellerGuidelines = lazy(() => import('./pages/seller/SellerGuidelines'))
const PricingPage = lazy(() => import('./pages/PricingPage'))
const HelpCenter = lazy(() => import('./pages/HelpCenter'))
const TrustCenter = lazy(() => import('./pages/TrustCenter'))
const DiscoverPage = lazy(() => import('./pages/DiscoverPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const TermsPage = lazy(() => import('./pages/TermsPage'))
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'))

// Context Providers
import { AuthProvider } from './contexts/AuthContext'
import GuideProvider from './components/onboarding/GuideProvider'
import { WelcomeGuide } from './components/onboarding/Guide'
import { CartProvider } from './contexts/CartContext'
import { FavoritesProvider } from './contexts/FavoritesContext'

// Protected Route Component
import ProtectedRoute from './components/common/ProtectedRoute'
import PageTransition from './components/common/PageTransition'
import UnderDevelopment from './components/common/UnderDevelopment'
import MarketplaceBrowsingNotice from './components/common/MarketplaceBrowsingNotice'
import NotFoundPage from './components/common/NotFoundPage'
import { sectionRoutes } from './components/seo/sectionLocales'
import RouteSeo from './components/seo/RouteSeo'
import LocalizedBrand from './components/common/LocalizedBrand'
import TarifitPreview from './components/common/TarifitPreview'
import { API_ORIGIN } from './config/apiUrl'

const PageLoadingFallback = () => (
  <div
    aria-busy="true"
    aria-live="polite"
    role="status"
    style={{
      alignItems: 'center',
      display: 'flex',
      justifyContent: 'center',
      minHeight: '45vh',
      padding: '2rem',
    }}
  >
    <div style={{ color: '#216275', fontWeight: 600 }}>Loading page...</div>
  </div>
)

function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AppContent />
    </BrowserRouter>
  )
}

function AppContent() {
  const location = useLocation()
  const transitionKey = /^\/(login|register)\/?$/i.test(location.pathname) ? 'google-auth' : location.pathname
  const [apiAvailable, setApiAvailable] = useState(null)
  const [availabilityAttempt, setAvailabilityAttempt] = useState(0)
  const isHomeRoute = location.pathname === '/'

  useEffect(() => watchAvailability(`${API_ORIGIN}/health`, setApiAvailable), [availabilityAttempt])

  return (
      <AuthProvider>
        <GuideProvider>
        <CartProvider>
          <FavoritesProvider>
            <LocalizedBrand><div className={`app-shell${isHomeRoute ? ' app-shell--home' : ''}`} style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
              <RouteSeo />
              <Navbar showAccountName={!isHomeRoute} />
              <main className="app-main">
                {apiAvailable === false && <MarketplaceBrowsingNotice onRetry={() => { setApiAvailable(null); setAvailabilityAttempt((attempt) => attempt + 1) }} />}
                <TarifitPreview />
                <WelcomeGuide />
                <PageTransition key={transitionKey}>
                    <Suspense fallback={<PageLoadingFallback />}>
                    <Routes location={location}>
                  {/* Public Routes */}
                  <Route path="/" element={<HomePage />} />
                  {sectionRoutes.filter(r=>r.metadata).map(({path,base})=>{
                    const Page={'/products':ProductsPage,'/services':ServicesPage,'/courses':CoursesPage,'/food-market':MidaPage,'/findit':FindItPage}[base];
                    return <Route key={path} path={path} element={<Page/>}/>;
                  })}
                  <Route path="/products" element={<ProductsPage />} />
                  <Route path="/product/:id" element={<ProductDetailsPage />} />
                  {/* Digital downloads remain parked. Food Market uses the hardened physical-product COD workflow. */}
                  <Route path="/courses" element={<CoursesPage />} />
                  <Route path="/course/:id" element={<CourseDetailsPage />} />
                  <Route path="/services" element={<ServicesPage />} />
                  <Route path="/service/:id" element={<ServiceDetailsPage />} />
                  <Route path="/food-market" element={<MidaPage />} />
                  <Route path="/mida" element={<Navigate to="/food-market" replace />} />
                  <Route path="/local-foods" element={<Navigate to="/food-market" replace />} />
                  <Route path="/digital" element={<Navigate to="/food-market" replace />} />
                  <Route path="/digital/:id" element={<Navigate to="/food-market" replace />} />
                  <Route path="/findit" element={<FindItPage />} />
                  <Route path="/bookings" element={<UnderDevelopment sectionKey="bookings" />} />
                  <Route path="/booking/:id" element={<UnderDevelopment sectionKey="bookings" />} />
                  <Route path="/search" element={<SearchPage />} />

                  <Route path="/admin" element={
                    <ProtectedRoute requiredRoles={['admin', 'super_admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/cod-reconciliation" element={
                    <ProtectedRoute requiredCapability="canReconcileCod">
                      <CODReconciliation />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/service-reconciliation" element={
                    <ProtectedRoute requiredCapability="canReconcileServices">
                      <ServiceReconciliationPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/course-reconciliation" element={
                    <ProtectedRoute requiredCapability="canReconcileServices">
                      <CourseReconciliationPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/disputes" element={
                    <ProtectedRoute requiredCapability="canReconcileCod">
                      <CODDisputesPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/operations-team" element={
                    <ProtectedRoute requiredRoles={['admin', 'super_admin']}>
                      <OperationsTeamPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/product-reports" element={
                    <ProtectedRoute requiredRoles={['admin', 'super_admin']}>
                      <ProductReportsPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/admin/error-tracking" element={
                    <ProtectedRoute requiredCapability="canTrackErrors">
                      <ErrorTrackingPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/operations/cod" element={
                    <ProtectedRoute requiredCapability="canOperateCod">
                      <CODOperationsDesk />
                    </ProtectedRoute>
                  } />
                  <Route path="/operations/disputes" element={
                    <ProtectedRoute requiredCapability="canOperateCod">
                      <CODDisputesPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/payment/success" element={<PaymentSuccess />} />
                  <Route path="/payment/failed" element={<PaymentFailed />} />

                  {/* Auth Pages */}
                  <Route element={<GoogleAuthLayout />}>
                    <Route path="/login" element={<LoginPage />} />
                    <Route path="/register" element={<RegisterPage />} />
                  </Route>
                  
                  {/* Footer Pages */}
                  <Route path="/seller-guidelines" element={<SellerGuidelines />} />
                  <Route path="/pricing" element={<PricingPage />} />
                  <Route path="/help" element={<HelpCenter />} />
                  <Route path="/trust" element={<TrustCenter />} />
                  <Route path="/discover" element={<DiscoverPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/terms" element={<TermsPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />

                  {/* Public Profile Route */}
                  <Route path="/profile/:userId" element={<PublicProfilePage />} />

                  {/* Protected Routes - Require Authentication */}
                  <Route path="/cart" element={
                    <ProtectedRoute>
                      <CartPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/my-rifkando" element={<ProtectedRoute><BuyerHome /></ProtectedRoute>} />
                  <Route path="/alerts" element={<ProtectedRoute><Alerts /></ProtectedRoute>} />
                  <Route path="/favorites" element={
                    <ProtectedRoute>
                      <FavoritesPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/checkout" element={
                    <ProtectedRoute>
                      <CheckoutPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/orders" element={
                    <ProtectedRoute>
                      <OrdersPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/orders/:id" element={
                    <ProtectedRoute>
                      <OrderDetailsPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/my-purchases" element={
                    <ProtectedRoute>
                      <UnderDevelopment sectionKey="digital" />
                    </ProtectedRoute>
                  } />
                  <Route path="/findit/dashboard" element={
                    <ProtectedRoute>
                      <FindItDashboardPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/service-requests" element={
                    <ProtectedRoute>
                      <ServiceRequestsPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/service-workroom/:id" element={
                    <ProtectedRoute>
                      <ServiceWorkroomPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/messages" element={
                    <ProtectedRoute>
                      <MessagesInbox />
                    </ProtectedRoute>
                  } />
                  <Route path="/messages/:userId" element={
                    <ProtectedRoute>
                      <ChatPage />
                    </ProtectedRoute>
                  } />
                  <Route path="/my-appointments" element={<Navigate to="/findit/dashboard" replace />} />
                  <Route path="/profile" element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  } />
                  <Route path="/choose-seller-type" element={
                    <ProtectedRoute>
                      <SellerTypePage />
                    </ProtectedRoute>
                  } />

                  {/* Seller Dashboard Routes - Require Seller Role */}
                  <Route path="/seller/dashboard" element={
                    <ProtectedRoute requiredRole="seller">
                      <DashboardLayout />
                    </ProtectedRoute>
                  }>
                    <Route index element={<Overview />} />
                    <Route path="overview" element={<Overview />} />
                    <Route path="products" element={<ProductsDashboard />} />
                    <Route path="products/add" element={<AddProduct />} />
                    <Route path="products/:id/edit" element={<EditProduct />} />
                    <Route path="food-market" element={<MidaDashboard />} />
                    <Route path="food-market/add" element={<AddMidaListing />} />
                    <Route path="mida/*" element={<Navigate to="../food-market" replace />} />
                    {/* Services are a request-and-hire marketplace. Courses and digital remain parked. */}
                    <Route path="courses" element={<CoursesDashboard />} />
                    <Route path="courses/add" element={<AddCourse />} />
                    <Route path="courses/:id/edit" element={<EditCourse />} />
                    <Route path="courses/:id/lessons" element={<LessonsManager />} />
                    <Route path="services" element={<ServicesDashboard />} />
                    <Route path="services/profile" element={<ServiceProfile />} />
                    <Route path="services/payout-profile" element={<ServicePayoutProfile />} />
                    <Route path="services/add" element={<AddService />} />
                    <Route path="services/:id/edit" element={<EditService />} />
                    <Route path="services/:id/packages" element={<PackagesManager />} />
                    <Route path="digital/*" element={<Navigate to="../food-market" replace />} />
                    <Route path="findit" element={<SellerFindItPage />} />
                    <Route path="bookings/*" element={<UnderDevelopment sectionKey="bookings" sellerWorkspace />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="wallet" element={<Wallet />} />
                    <Route path="orders" element={<SellerOrders />} />
                    <Route path="disputes" element={<SellerDisputes />} />
                    <Route path="offers" element={<SellerOffers />} />
                    <Route path="messages" element={<MessagesInbox />} />
                    <Route path="messages/:userId" element={<ChatPage />} />
                    <Route path="favorites" element={<FavoritesPage />} />
                    <Route path="cart" element={<CartPage />} />
                  </Route>
                  <Route path="*" element={<NotFoundPage />} />
                    </Routes>
                    </Suspense>
                </PageTransition>
              </main>
              <Footer />
            </div></LocalizedBrand>
            <Toaster 
              position="top-center"
              toastOptions={{
                duration: 4000,
                style: {
                  fontFamily: 'Inter, sans-serif',
                  fontSize: '14px',
                },
              }}
            />
          </FavoritesProvider>
        </CartProvider>
        </GuideProvider>
      </AuthProvider>
  )
}

export default App
