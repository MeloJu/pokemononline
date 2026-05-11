import { HTMLAttributes } from 'react';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'locked' | 'unlocked';
}

export function Badge({ variant = 'unlocked', className = '', children, ...props }: BadgeProps) {
  const variantStyles = {
    locked: 'bg-muted text-muted-foreground border border-border',
    unlocked: 'bg-gradient-to-r from-accent to-primary/20 text-accent-foreground border border-accent'
  };

  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-sm shadow-sm ${variantStyles[variant]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
