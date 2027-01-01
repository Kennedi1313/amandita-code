import { ReactNode } from "react";

export const CheckoutStepCard = ({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) => (
  <section className={`store-card min-w-0 p-5 sm:p-6 ${className}`}>
    {children}
  </section>
);

export const CheckoutStepFooter = ({
  backAction,
  nextAction,
  middleAction,
  className = "",
}: {
  backAction: ReactNode;
  nextAction: ReactNode;
  middleAction?: ReactNode;
  className?: string;
}) => (
  <div
    className={`mt-5 flex flex-col-reverse gap-2 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between ${className}`}
  >
    {backAction}
    {middleAction}
    {nextAction}
  </div>
);
