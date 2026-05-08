import { HTMLAttributes } from 'react'

type BadgeVariant = 'locked' | 'unlocked'

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
}

const variantClass: Record<BadgeVariant, string> = {
  locked: 'badge badge-locked',
  unlocked: 'badge badge-unlocked'
}

export function Badge({ variant = 'unlocked', className = '', ...props }: BadgeProps) {
  const classes = `${variantClass[variant]} ${className}`.trim()
  return <span className={classes} {...props} />
}
