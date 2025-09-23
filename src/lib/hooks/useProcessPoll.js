import { useState, useEffect, useCallback, useRef } from "react";

/**
 * Custom hook for polling process events from the backend
 * @param {string} requestId - The request ID to poll for
 * @param {Object} opts - Options including intervalMs (default 1000ms)
 * @returns {Object} - { events, loading, error, refresh }
 */
export function useProcessPoll(requestId, opts = {}) {
  const { intervalMs = 1000 } = opts;
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const intervalRef = useRef(null);
  const timeoutRef = useRef(null);

  const fetchEvents = useCallback(async () => {
    if (!requestId) return;

    try {
      setLoading(true);
      setError(null);

      const response = await fetch(
        `/api/process?request_id=${encodeURIComponent(requestId)}`
      );

      if (response.ok) {
        const data = await response.json();
        setEvents(data.events || []);

        // Stop polling if we have a final step
        const finalSteps = [
          "saved_ticket",
          "final_response_sent",
          "processing_complete",
        ];
        const hasFinalStep = data.events?.some((event) =>
          finalSteps.includes(event.step)
        );

        if (hasFinalStep) {
          if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
          }
        }
      } else if (response.status === 404) {
        // No events yet, keep polling
        setEvents([]);
      } else {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
    } catch (err) {
      console.error("Error fetching process events:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  const refresh = useCallback(() => {
    fetchEvents();
  }, [fetchEvents]);

  useEffect(() => {
    if (!requestId) {
      setEvents([]);
      setError(null);
      return;
    }

    // Initial fetch
    fetchEvents();

    // Set up polling
    intervalRef.current = setInterval(fetchEvents, intervalMs);

    // Set up timeout to stop polling after 60 seconds
    timeoutRef.current = setTimeout(() => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }, 60000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [requestId, intervalMs, fetchEvents]);

  return { events, loading, error, refresh };
}
