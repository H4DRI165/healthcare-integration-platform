import type { ReactNode } from "react";

interface Props {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, action }: Props) {
  return (
    <div className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="page-description">{description}</p>
      </div>
      {action !== undefined && (
        <div className="page-header-action">{action}</div>
      )}
    </div>
  );
}
