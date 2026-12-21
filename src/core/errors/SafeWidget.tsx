import React, { type ReactNode } from 'react';
import { ComponentBoundary } from './ComponentBoundary';

interface SafeWidgetProps {
  name: string;
  silent?: boolean;
  children: ReactNode;
}

/**
 * Ergonomic boundary wrapper for screen cards, illustrations, and feature blocks.
 */
export function SafeWidget({ name, silent = false, children }: SafeWidgetProps) {
  return (
    <ComponentBoundary name={name} silent={silent}>
      {children}
    </ComponentBoundary>
  );
}
