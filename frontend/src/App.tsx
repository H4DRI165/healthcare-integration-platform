import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Hl7Page } from "./pages/Hl7Page";
import { ImagingPage } from "./pages/ImagingPage";
import { LogsPage } from "./pages/LogsPage";
import { PatientDetailPage } from "./pages/PatientDetailPage";
import { PatientFormPage } from "./pages/PatientFormPage";
import { PatientsPage } from "./pages/PatientsPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/patients" replace />} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="patients/new" element={<PatientFormPage />} />
        <Route path="patients/:id" element={<PatientDetailPage />} />
        <Route path="patients/:id/edit" element={<PatientFormPage />} />
        <Route path="imaging" element={<ImagingPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="hl7" element={<Hl7Page />} />
        <Route path="*" element={<PlaceholderPage title="Page not found" />} />
      </Route>
    </Routes>
  );
}
