'use client';

import React, { useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Select } from '@/components/ui/Select';
import { Button } from '@/components/ui/Button';
import { DAYS_AR, PeriodConfig, getCourseTypeLabelAr } from '@/lib/utils';

export interface CourseOption {
  _id: string;
  name: string;
  code: string;
  type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY';
  stage?: { _id: string; name: string; stageNumber: number; section?: string } | string;
  assignedDoctor?: { _id: string; fullName: string } | string;
}

export interface DoctorOption {
  _id: string;
  fullName: string;
}

export interface RoomOption {
  _id: string;
  roomNumber: string;
  roomType: 'LECTURE_HALL' | 'LAB';
  capacity: number;
  isAvailable: boolean;
}

export interface StageOption {
  _id: string;
  name: string;
  stageNumber: number;
  section?: string;
}

interface AddSlotModalProps {
  isOpen: boolean;
  onClose: () => void;
  dayOfWeek: number;
  period: PeriodConfig;
  targetStage: StageOption | null;
  allActiveDays: number[];
  periods: PeriodConfig[];
  courses: CourseOption[];
  doctors: DoctorOption[];
  rooms: RoomOption[];
  isSubmitting: boolean;
  onSubmit: (payload: {
    courseId: string;
    stageId: string;
    doctorId: string;
    roomId: string;
    dayOfWeek: number;
    timeSlot: string;
    type: 'THEORY' | 'PRACTICAL' | 'ACTIVITY';
  }) => void;
}

const AddSlotForm: React.FC<Omit<AddSlotModalProps, 'isOpen'>> = ({
  onClose,
  dayOfWeek: initialDay,
  period: initialPeriod,
  targetStage,
  allActiveDays,
  periods,
  courses,
  doctors,
  rooms,
  isSubmitting,
  onSubmit,
}) => {
  const [selectedDay, setSelectedDay] = useState<number>(initialDay);
  const [selectedPeriodNum, setSelectedPeriodNum] = useState<number>(initialPeriod.periodNumber);
  const [courseId, setCourseId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [type, setType] = useState<'THEORY' | 'PRACTICAL' | 'ACTIVITY'>('THEORY');

  const stageId = targetStage?._id || '';
  const stageCourses = courses.filter((c) => {
    const cStage = typeof c.stage === 'string' ? c.stage : c.stage?._id;
    return !stageId || cStage === stageId;
  });

  const handleCourseChange = (nextCourseId: string) => {
    setCourseId(nextCourseId);
    const chosen = courses.find((c) => c._id === nextCourseId);
    if (chosen) {
      setType(chosen.type || 'THEORY');
      const doc =
        typeof chosen.assignedDoctor === 'string'
          ? chosen.assignedDoctor
          : chosen.assignedDoctor?._id;
      if (doc) setDoctorId(doc);
    }
  };

  const activeRooms = rooms.filter((r) => r.isAvailable);
  const chosenPeriod = periods.find((p) => p.periodNumber === selectedPeriodNum) || initialPeriod;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseId || !stageId || !doctorId || !roomId || chosenPeriod.isPaused) return;
    onSubmit({
      courseId,
      stageId,
      doctorId,
      roomId,
      dayOfWeek: selectedDay,
      timeSlot: `${chosenPeriod.startTime}-${chosenPeriod.endTime}`,
      type,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label="اليوم الدراسي"
          value={String(selectedDay)}
          onChange={(e) => setSelectedDay(Number(e.target.value))}
          options={allActiveDays.map((d) => ({ value: String(d), label: DAYS_AR[d] || '' }))}
        />
        <Select
          label="الفترة الزمنية"
          value={String(selectedPeriodNum)}
          onChange={(e) => setSelectedPeriodNum(Number(e.target.value))}
          options={periods
            .filter((p) => !p.isPaused)
            .map((p) => ({
              value: String(p.periodNumber),
              label: `الفترة ${p.periodNumber} (${p.headerTime})`,
            }))}
        />
      </div>

      <Select
        label="المادة الدراسية"
        placeholder="اختر المادة..."
        value={courseId}
        onChange={(e) => handleCourseChange(e.target.value)}
        options={(stageCourses.length > 0 ? stageCourses : courses).map((c) => ({
          value: c._id,
          label: `${c.name} (${getCourseTypeLabelAr(c.type)})`,
        }))}
        required
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Select
          label="المدرس / الأستاذ"
          placeholder="اختر الأستاذ..."
          value={doctorId}
          onChange={(e) => setDoctorId(e.target.value)}
          options={doctors.map((d) => ({ value: d._id, label: d.fullName }))}
          required
        />
        <Select
          label="التصنيف"
          value={type}
          onChange={(e) => setType(e.target.value as 'THEORY' | 'PRACTICAL' | 'ACTIVITY')}
          options={[
            { value: 'THEORY', label: 'نظري (ن)' },
            { value: 'PRACTICAL', label: 'عملي / مختبر (ع)' },
            { value: 'ACTIVITY', label: 'نشاط / إرشاد (-)' },
          ]}
        />
      </div>

      <Select
        label="القاعة / المختبر"
        placeholder="اختر القاعة..."
        value={roomId}
        onChange={(e) => setRoomId(e.target.value)}
        options={activeRooms.map((r) => ({
          value: r._id,
          label: `${r.roomNumber} — ${r.roomType === 'LAB' ? 'مختبر' : 'قاعة نظرية'} (${r.capacity} مقعد)`,
        }))}
        required
      />

      {targetStage && (
        <div className="rounded-2xl bg-input ring-1 ring-white/[0.06] px-4 py-3 flex items-center justify-between text-xs">
          <span className="text-ink-muted font-medium">الشُعبة المستهدفة</span>
          <span className="font-bold text-ink">
            {targetStage.name} • {targetStage.section || 'الشعبة (1)'}
          </span>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.06]">
        <Button variant="secondary" type="button" onClick={onClose}>
          إلغاء
        </Button>
        <Button type="submit" isLoading={isSubmitting}>
          إضافة وفحص التضارب
        </Button>
      </div>
    </form>
  );
};

export const AddSlotModal: React.FC<AddSlotModalProps> = ({ isOpen, ...props }) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={props.onClose}
      title="إضافة محاضرة إلى الجدول"
      subtitle={
        props.targetStage
          ? `${props.targetStage.name} — ${props.targetStage.section || 'الشعبة (1)'}`
          : undefined
      }
    >
      {isOpen && (
        <AddSlotForm
          key={`${props.dayOfWeek}_${props.period.periodNumber}_${props.targetStage?._id || ''}`}
          {...props}
        />
      )}
    </Modal>
  );
};
