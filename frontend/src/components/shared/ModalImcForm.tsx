import { Modal, Box, Typography, TextField, Button } from '@mui/material';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import useLanguage from '../../hooks/useLanguage';
import type { ImcRecord } from '../../data/recordsMock';
import { useEffect, useState } from 'react';

const PESO_MIN = 0.2;
const PESO_MAX = 500;
const ALTURA_MIN = 25;
const ALTURA_MAX = 250;

const parseDecimal = (value: string) => Number(value.replace(',', '.'));

const imcSchema = z.object({
  peso: z.string()
    .min(1, 'El peso es obligatorio')
    .refine((val) => {
      const parsed = parseDecimal(val);
      return !isNaN(parsed) && parsed >= PESO_MIN && parsed <= PESO_MAX;
    }, 'Ingresa un peso válido entre 0,20 y 500 kg'),
  altura: z.string()
    .min(1, 'La talla es obligatoria')
    .refine((val) => {
      const parsed = parseDecimal(val);
      return !isNaN(parsed) && parsed >= ALTURA_MIN && parsed <= ALTURA_MAX;
    }, 'Ingresa una talla válida entre 25 y 250 cm'),
  fecha: z.string().min(1, 'La fecha es obligatoria'),
});

type ImcFormData = z.infer<typeof imcSchema>;

interface ModalImcFormProps {
  open: boolean;
  onClose: () => void;
  onSave: (data: { peso: number; altura: number; fecha: string }) => void | Promise<boolean>;
  record?: ImcRecord | null;
  title?: string;
  submitLabel?: string;
}

const obtenerFechaActual = () => {
  const hoy = new Date();
  const offset = hoy.getTimezoneOffset();
  const fechaLocal = new Date(hoy.getTime() - offset * 60 * 1000);
  return fechaLocal.toISOString().split('T')[0];
};

export default function ModalImcForm({
  open,
  onClose,
  onSave,
  record,
  title,
  submitLabel,
}: ModalImcFormProps) {
  const { t } = useLanguage('monitoreoFisico');
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ImcFormData>({
    resolver: zodResolver(imcSchema),
    mode: 'onChange',
    defaultValues: { peso: '', altura: '', fecha: '' },
  });

  useEffect(() => {
    if (open) {
      reset(
        record
          ? {
              peso: String(record.peso),
              altura: String(record.estatura),
              fecha: record.fechaISO.split('T')[0],
            }
          : { peso: '', altura: '', fecha: obtenerFechaActual() }
      );
    }
  }, [open, reset, record]);

  const onSubmit = async (data: ImcFormData) => {
    setSaving(true);
    try {
      const result = await onSave({
        peso: parseDecimal(data.peso),
        altura: parseDecimal(data.altura),
        fecha: data.fecha,
      });
      if (result !== false) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} aria-labelledby="modal-imc-title">
      <Box
        component="form"
        onSubmit={handleSubmit(onSubmit)}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 400,
          bgcolor: 'background.paper',
          borderRadius: 2,
          boxShadow: 24,
          p: 4,
        }}
      >
        <Typography
          id="modal-imc-title"
          variant="h6"
          component="h2"
          color="primary.dark"
          sx={{ fontWeight: 600, mb: 2, textAlign: 'center' }}
        >
          {title ?? t('modalTitle')}
        </Typography>

        <TextField
          {...register('peso')}
          fullWidth
          margin="normal"
          label={t('weightLabel')}
          type="number"
          slotProps={{
            input: { endAdornment: <span>Kg</span> },
            htmlInput: { min: PESO_MIN, max: PESO_MAX, step: 0.01 },
          }}
          error={!!errors.peso}
          helperText={errors.peso?.message}
        />

        <TextField
          {...register('altura')}
          fullWidth
          margin="normal"
          label={t('heightLabel')}
          type="number"
          slotProps={{
            input: { endAdornment: <span>cm</span> },
            htmlInput: { min: ALTURA_MIN, max: ALTURA_MAX, step: 1 },
          }}
          error={!!errors.altura}
          helperText={errors.altura?.message}
        />

        <TextField
          {...register('fecha')}
          fullWidth
          margin="normal"
          label={t('dateLabel')}
          type="date"
          slotProps={{ inputLabel: { shrink: true } }}
          error={!!errors.fecha}
          helperText={errors.fecha?.message}
        />

        <Button
          type="submit"
          sx={{ mt: 3, py: 1 }}
          variant="contained"
          color="primary"
          fullWidth
          disabled={saving}
        >
          {submitLabel ?? t('saveButton')}
        </Button>
      </Box>
    </Modal>
  );
}
