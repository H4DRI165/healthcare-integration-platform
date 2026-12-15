import { Link } from "react-router-dom";
import { PageHeader } from "../components/PageHeader";

export function NotFoundPage() {
  return (
    <>
      <PageHeader
        eyebrow="NOT FOUND"
        title="Page not found"
        description="This address does not match a page in the platform."
      />
      <Link className="button button-secondary" to="/patients">
        Return to patients
      </Link>
    </>
  );
}
