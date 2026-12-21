import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export interface ComponentBoundaryProps {
  /** Human-readable name of the isolated module for diagnostics & fallback UI */
  name: string;
  /** Optional custom fallback renderer */
  fallback?: (args: { error: Error; reset: () => void; name: string }) => ReactNode;
  /** Optional silent mode for purely decorative sub-elements (e.g. ambient graphics) */
  silent?: boolean;
  children: ReactNode;
}

interface ComponentBoundaryState {
  hasError: boolean;
  error: Error | null;
}

/**
 * Fault-isolating React ErrorBoundary.
 * Guarantees that if an individual widget, illustration, or feature card throws,
 * the rest of the application stays responsive and recoverable.
 */
export class ComponentBoundary extends Component<
  ComponentBoundaryProps,
  ComponentBoundaryState
> {
  state: ComponentBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ComponentBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (__DEV__) {
      console.warn(
        `[ComponentBoundary:${this.props.name}] Isolated component failure:`,
        error.message,
        info.componentStack
      );
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.silent) {
      return null;
    }

    if (this.props.fallback && this.state.error) {
      return this.props.fallback({
        error: this.state.error,
        reset: this.handleReset,
        name: this.props.name,
      });
    }

    return (
      <View
        accessibilityRole="alert"
        style={styles.fallbackCard}
      >
        <Text style={styles.title}>{this.props.name} unavailable</Text>
        <Text style={styles.subtitle}>
          This module hit an unexpected error, but the rest of RescueBeacon is working normally.
        </Text>
        <Pressable
          onPress={this.handleReset}
          style={({ pressed }) => [styles.retryButton, pressed && styles.retryButtonPressed]}
          accessibilityRole="button"
          accessibilityLabel={`Retry ${this.props.name}`}
        >
          <Text style={styles.retryText}>Retry module</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  fallbackCard: {
    borderRadius: 20,
    padding: 16,
    backgroundColor: 'rgba(24, 29, 54, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    gap: 8,
  },
  title: {
    color: '#F6F8FF',
    fontSize: 15,
    fontWeight: '600',
  },
  subtitle: {
    color: '#9EA6C3',
    fontSize: 13,
    lineHeight: 18,
  },
  retryButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: 'rgba(90, 103, 255, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(90, 103, 255, 0.5)',
    marginTop: 4,
  },
  retryButtonPressed: {
    opacity: 0.75,
  },
  retryText: {
    color: '#D8DDFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
