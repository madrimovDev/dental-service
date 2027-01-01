import { getPatientNoShowStrikes, updateAppointment, waiveNoShowStrike } from '@dental/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { patientKeys } from '@/features/patients/patients.keys';
import { queueKeys } from '@/features/queue/queue.keys';
import { scheduleKeys } from '@/features/schedule/schedule.keys';
import { appointmentKeys } from './appointments.keys';

export function useMarkNoShow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patientId,
      reason,
      excused,
    }: {
      id: string;
      patientId: string;
      reason: string;
      excused: boolean;
    }) => {
      await updateAppointment(id, { status: 'no_show', cancellationReason: reason });
      if (!excused) return { waiveFailed: false };
      try {
        const summary = await getPatientNoShowStrikes(patientId).then((r) => r.data);
        const strike = summary.strikes.find((s) => s.appointmentId === id && !s.waived);
        if (strike) await waiveNoShowStrike(strike.id, { reason });
        return { waiveFailed: false };
      } catch {
        return { waiveFailed: true };
      }
    },
    onSettled: (_data, _error, { patientId }) => {
      void qc.invalidateQueries({ queryKey: appointmentKeys.all });
      void qc.invalidateQueries({ queryKey: scheduleKeys.all });
      void qc.invalidateQueries({ queryKey: queueKeys.all });
      void qc.invalidateQueries({ queryKey: patientKeys.noShowStrikes(patientId) });
      void qc.invalidateQueries({ queryKey: patientKeys.all });
    },
  });
}
