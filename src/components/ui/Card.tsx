import React from 'react';

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'bordered' | 'elevated';
  children: React.ReactNode;
}

const variantClasses = {
  default: 'bg-white rounded-lg shadow-md',
  bordered: 'bg-white rounded-lg border-2 border-light-bg',
  elevated: 'bg-white rounded-lg shadow-lg',
};

export function Card({
  variant = 'default',
  className = '',
  ...props
}: CardProps) {
  const variantClass = variantClasses[variant];
  const baseClasses = 'p-6 transition-shadow hover:shadow-lg';

  return (
    <div
      className={`${variantClass} ${baseClasses} ${className}`}
      {...props}
    />
  );
}
