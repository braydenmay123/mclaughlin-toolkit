import React, { forwardRef, useEffect, useImperativeHandle, useState } from 'react';
import GateModal from '@/components/GateModal';
import { getGateStatus } from '@/utils/gateStorage';

export interface ResultsGateHandle {
  open: () => void;
}

interface ResultsGateProps {
  pageSource: string;
  toolName: string;
  /** Called after the visitor submits the form successfully. */
  onSubmitted?: () => void;
}

/**
 * Shows the lead-capture form once the user reaches a tool's results screen.
 * The calculators themselves stay open; the form appears only here, and
 * dismissing it never blocks the results. A ref lets a screen open the
 * form on demand (e.g. before sending a report to the advisor).
 */
const ResultsGate = forwardRef<ResultsGateHandle, ResultsGateProps>(
  function ResultsGate({ pageSource, toolName, onSubmitted }, ref) {
    const [visible, setVisible] = useState(false);

    useImperativeHandle(ref, () => ({
      open: () => setVisible(true),
    }));

    useEffect(() => {
      let mounted = true;
      getGateStatus()
        .then((status) => {
          if (mounted && !status?.passed) {
            setVisible(true);
          }
        })
        .catch(() => {
          if (mounted) {
            setVisible(true);
          }
        });
      return () => {
        mounted = false;
      };
    }, []);

    return (
      <GateModal
        visible={visible}
        onSuccess={() => {
          setVisible(false);
          onSubmitted?.();
        }}
        onClose={() => setVisible(false)}
        pageSource={pageSource}
        title={`Your ${toolName} results are ready`}
        subtitle="Share your details and a McLaughlin Financial advisor can walk you through these numbers — no cost, no obligation."
      />
    );
  }
);

export default ResultsGate;
