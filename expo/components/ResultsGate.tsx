import React, { useEffect, useState } from 'react';
import GateModal from '@/components/GateModal';
import { getGateStatus } from '@/utils/gateStorage';

interface ResultsGateProps {
  pageSource: string;
  toolName: string;
}

/**
 * Shows the lead-capture form once the user reaches a tool's results screen.
 * The calculators themselves stay open; the form appears only here, and
 * dismissing it never blocks the results.
 */
export default function ResultsGate({ pageSource, toolName }: ResultsGateProps) {
  const [visible, setVisible] = useState(false);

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
      onSuccess={() => setVisible(false)}
      onClose={() => setVisible(false)}
      pageSource={pageSource}
      title={`Your ${toolName} results are ready`}
      subtitle="Share your details and a McLaughlin Financial advisor can walk you through these numbers — no cost, no obligation."
    />
  );
}
