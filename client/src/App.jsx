import { Route, Routes } from "react-router-dom";
import Layout from "./components/Layout";
import { ToastProvider } from "./components/ui";
import ProfilePage from "./pages/ProfilePage";
import MatchesPage from "./pages/MatchesPage";
import ContactProfilePage from "./pages/ContactProfilePage";
import EmailReviewPage from "./pages/EmailReviewPage";
import TrackerPage from "./pages/TrackerPage";
import AddCompanyPage from "./pages/AddCompanyPage";

export default function App() {
  return (
    <ToastProvider>
      <Layout>
        <Routes>
          <Route path="/" element={<ProfilePage />} />
          <Route path="/matches" element={<MatchesPage />} />
          <Route path="/contacts" element={<ContactProfilePage />} />
          <Route path="/contacts/:id" element={<ContactProfilePage />} />
          <Route path="/review" element={<EmailReviewPage />} />
          <Route path="/tracker" element={<TrackerPage />} />
          <Route path="/add-company" element={<AddCompanyPage />} />
        </Routes>
      </Layout>
    </ToastProvider>
  );
}
