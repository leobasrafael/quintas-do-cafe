import type { ReactNode } from 'react';
import { Spinner, Text } from '@simple-ds/react';

export function Page({ title, subtitle, actions, children }: { title: string; subtitle?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <div className="page-head">
        <div>
          <Text as="h1" variant="titleLg">{title}</Text>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="row">{actions}</div>}
      </div>
      {children}
    </>
  );
}

export const Loading = () => <div className="empty"><Spinner /></div>;
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
