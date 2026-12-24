import { useEffect, useState } from 'react';
import { useNavigate, useLoaderData, useSearchParams } from 'react-router-dom';
import { useMobile } from '../../hooks/useMobile';
import { Search, CheckCircle, Play, Calendar } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '../../components/ui/dialog';
import { Card, CardContent } from '../../components/ui/Card';
import { Alert, AlertDescription } from '../../components/ui/Alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../components/ui/select';
import { DataTable } from '../../components/data-visualization/DataTable';
import type { ColumnDef, Row } from '@tanstack/react-table';
import { useAuthStore } from '../../store/authStore';
import { Club, CLUB_OPTIONS } from '../../constants';
import { countTntSectionMarks } from '../../lib/pdf/achievementMarks';
import type { User } from '../../models/User';
import { useSparksHandbookStore } from '../../store/sparksHandbookStore';
import { SPARKS_HANDBOOKS } from '../../constants/sparksHandbooks';
import { SparksHandbook } from '../../models/SparksHandbookProgress';
import type { StudentHandbookSummary } from '../../models/SparksHandbookProgress';
import { useAttendanceStore } from '../../store/attendanceStore';
import { AttendanceStatus, type Attendance } from '../../models/Attendance';
import type { Student } from '../../models/Student';
import { errorText, notifyError, notifySuccess } from '../../lib/notify';
import { cn } from '@/lib/utils';
import { groupHeadingClass } from '../../components/ui/typeScale';
import { koreanDateKey } from '../../utils/date';
import {
  canEditSaturdayRecord,
  canEditSaturdayRecordNow,
} from '../../utils/saturdayRecordLock';
import { SaturdayRecordLockNotice } from '../../components/attendance/SaturdayRecordLockNotice';

type HandbookTableRow = {
  id: string
  name: string
  teacher: string
  quickComplete: Student
  todayCompleted: number
  currentProgress: string
  lastCompleted: string
}

function clubFromQuery(value: string | null): Club {
  if (value === Club.SPARKS || value === Club.TNT || value === Club.TREK) return value
  return Club.SPARKS
}

function withHandbookQuery(
  current: URLSearchParams,
  patch: { program?: string; date?: string },
) {
  const next = new URLSearchParams(current)
  if (patch.program) next.set('program', patch.program)
  if (patch.date) next.set('date', patch.date)
  return next
}

export default function HandbookPage() {
  const { students, teachers, attendances } = useLoaderData() as { students: Student[], teachers: User[], attendances: Attendance[] };
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuthStore();
    const {
    studentSummaries,
    studentProgresses,
    fetchStudentSummary,
    fetchStudentProgress,
    completeNextSection,
    pendingCounts,
    isLoading: sparksLoading,
    error,
  } = useSparksHandbookStore();

  const {
    fetchAttendances,
    createAttendance,
    updateAttendance,
  } = useAttendanceStore();

  const [searchTerm, setSearchTerm] = useState('');
  const selectedClub = clubFromQuery(searchParams.get('program'));
  const [filteredStudents, setFilteredStudents] = useState<Student[]>([]);
  const [studentsByTeacher, setStudentsByTeacher] = useState<Map<string, Student[]>>(new Map());
    const isMobile = useMobile();
  const [attendanceDialogOpen, setAttendanceDialogOpen] = useState(false);
  const selectedDate = searchParams.get('date') || koreanDateKey();
  const canEditSelectedDate = canEditSaturdayRecord(user, selectedDate);
  const canEditTodayProgress = canEditSaturdayRecordNow(user);
  const [selectedAttendances, setSelectedAttendances] = useState<Set<string>>(new Set());

        // 선택된 클럽 학생들의 진도 요약 가져오기
  useEffect(() => {
    if (students && user && selectedClub === Club.SPARKS) {
      const clubStudents = students.filter(student => student.club === selectedClub);
      clubStudents.forEach(student => {
        fetchStudentSummary(student.id);
        fetchStudentProgress(student.id);
      });
    }
  }, [students, user, selectedClub, fetchStudentSummary, fetchStudentProgress]);

  // 선생님별로 학생들 그룹화
  useEffect(() => {
    if (students && teachers.length > 0) {
      const clubStudents = students.filter(student => student.club === selectedClub);
      const teacherMap = new Map<string, Student[]>();

      // 각 선생님별로 학생들 그룹화
      teachers.forEach(teacher => {
        const teacherStudents = clubStudents.filter(student =>
          student.assignedTeacherId === teacher.uid
        );
        if (teacherStudents.length > 0) {
          teacherMap.set(teacher.uid, teacherStudents);
        }
      });

      // 미배정 학생들
      const unassignedStudents = clubStudents.filter(student =>
        !student.assignedTeacherId
      );
      if (unassignedStudents.length > 0) {
        teacherMap.set('unassigned', unassignedStudents);
      }

      setStudentsByTeacher(teacherMap);

      // 검색 필터링
      let allFilteredStudents: Student[] = [];
      teacherMap.forEach(students => {
        const filtered = students.filter(student =>
          student.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
        allFilteredStudents = [...allFilteredStudents, ...filtered];
      });

      setFilteredStudents(allFilteredStudents);
    }
  }, [students, teachers, searchTerm, selectedClub]);

  const getHandbookLabel = (handbook: SparksHandbook | null): string => {
    if (!handbook) return '미시작';
    const hb = SPARKS_HANDBOOKS.find((h) => h.id === handbook);
    return hb?.label || handbook;
  };

  const getProgressText = (summary?: StudentHandbookSummary, student?: Student): string => {
    if (selectedClub === Club.TNT) {
      const count = countTntSectionMarks(student?.achievementMarks)
      return count > 0 ? `통과 ${count}칸` : '기록 없음'
    }
    if (selectedClub !== Club.SPARKS) {
      return '준비 중';
    }

    if (!summary) return '진도 없음';
    if (!summary.nextStep) return '세 권 완료';
    return `${getHandbookLabel(summary.nextStep.handbook)} · ${summary.nextStep.label}`;
  };


  const handleStudentClick = (studentId: string) => {
    navigate(`/handbook/${studentId}`);
  };

  const handleQuickCompleteClick = async (student: Student) => {
    if (!user || !canEditTodayProgress) return;

    try {
      const nextSection = await completeNextSection(student.id);

      if (!nextSection) {
        notifyError('완료할 다음 칸이 없습니다.');
        return;
      }

      notifySuccess('진도를 완료했습니다.');
    } catch (error) {
      notifyError(errorText(error, '진도를 완료하지 못했습니다.'));
    }
  };


  // 출결 체크 관련 함수들
  const handleOpenAttendanceDialog = () => {
    // 해당 날짜의 기존 출결 데이터를 로드
    const existingAttendances = attendances?.filter(a =>
      a.date.toISOString().split('T')[0] === selectedDate
    ) || [];

    const presentStudentIds = new Set(
      existingAttendances
        .filter(a => a.status === AttendanceStatus.PRESENT)
        .map(a => a.studentId)
    );

    setSelectedAttendances(presentStudentIds);
    setAttendanceDialogOpen(true);
  };

  const handleSaveAttendance = async () => {
    if (!user || !canEditSelectedDate) return;

    try {
      // 기존 출결 데이터 삭제 후 새로 생성
      const existingAttendances = attendances?.filter(a =>
        a.date.toISOString().split('T')[0] === selectedDate
      ) || [];

      // 각 학생에 대해 출결 기록 생성/업데이트
      for (const student of students || []) {
        const isPresent = selectedAttendances.has(student.id);
        const existingAttendance = existingAttendances.find(a => a.studentId === student.id);

        if (existingAttendance) {
          // 기존 기록 업데이트
          await updateAttendance(existingAttendance.id, {
            ...existingAttendance,
            status: isPresent ? AttendanceStatus.PRESENT : AttendanceStatus.ABSENT,
          });
        } else {
          // 새 기록 생성
          await createAttendance({
            studentId: student.id,
            date: new Date(selectedDate),
            status: isPresent ? AttendanceStatus.PRESENT : AttendanceStatus.ABSENT,
            studentName: student.name,
            teacherId: '', // 핸드북 페이지에서는 선생님 정보 필요 없음
            teacherName: '',
          });
        }
      }

      await fetchAttendances(selectedDate);
      setAttendanceDialogOpen(false);
      notifySuccess('출석을 저장했습니다.');
    } catch (error) {
      notifyError(errorText(error, '출석을 저장하지 못했습니다.'));
    }
  };

  const handleStudentToggle = (studentId: string) => {
    if (!canEditSelectedDate) return;
    const newSelected = new Set(selectedAttendances);
    if (newSelected.has(studentId)) {
      newSelected.delete(studentId);
    } else {
      newSelected.add(studentId);
    }
    setSelectedAttendances(newSelected);
  };


  const getTodayCompletedCount = (studentId: string): number => {
    const today = koreanDateKey();
    const studentProgress = studentProgresses.get(studentId);
    if (!studentProgress) return 0;

    return studentProgress.filter(
      (progress) => koreanDateKey(progress.completedDate) === today,
    ).length;
  };

  // 데스크톱 테이블용 데이터 준비
  const tableData = filteredStudents.map(student => {
    const summary = studentSummaries.get(student.id);
    const teacher = teachers.find(t => t.uid === student.assignedTeacherId);
    const teacherName = !student.assignedTeacherId ? '미배정' : teacher?.displayName || '알 수 없음';

    return {
      id: student.id,
      name: student.name,
      teacher: teacherName,
      quickComplete: student,
      todayCompleted: getTodayCompletedCount(student.id),
      currentProgress: getProgressText(summary, student),
      lastCompleted: summary?.lastCompletedDate?.toLocaleDateString('ko-KR') || '-',
    };
  });

  // 데스크톱 테이블 컬럼 정의
  const columns: ColumnDef<typeof tableData[0]>[] = [
    {
      accessorKey: 'name',
      header: '학생 이름',
      cell: ({ row }) => (
        <div className="font-medium">{row.original.name}</div>
      ),
    },
    ...(selectedClub === Club.SPARKS ? [{
      accessorKey: 'quickComplete',
      header: '빠른 완료',
      cell: ({ row }: { row: Row<HandbookTableRow> }) => {
        const pending = (pendingCounts[row.original.id] || 0) > 0
        return (
        <Button
          variant="outline"
          aria-busy={pending}
          disabled={!canEditTodayProgress}
          onClick={(e) => {
            e.stopPropagation();
            handleQuickCompleteClick(row.original.quickComplete);
          }}
          className={pending ? 'opacity-70' : undefined}
        >
          <CheckCircle className="w-3 h-3 mr-1" />
          완료
        </Button>
        )
      },
    }] : []),
    ...(selectedClub === Club.SPARKS ? [{
      accessorKey: 'todayCompleted',
      header: '오늘 완료',
      cell: ({ row }: { row: Row<HandbookTableRow> }) => (
        <div className="text-sm text-muted-foreground">
          {row.original.todayCompleted}개
        </div>
      ),
    }] : []),
    {
      accessorKey: 'currentProgress',
      header: '현재 진도',
      cell: ({ row }) => (
        <div className="text-sm text-muted-foreground">
          {row.original.currentProgress}
        </div>
      ),
    },
    ...(selectedClub === Club.SPARKS ? [{
      accessorKey: 'lastCompleted',
      header: '마지막 완료',
      cell: ({ row }: { row: Row<HandbookTableRow> }) => (
        <div className="text-sm text-muted-foreground">
          {row.original.lastCompleted}
        </div>
      ),
    }] : []),
    {
      accessorKey: 'teacher',
      header: '담당 선생님',
      cell: ({ row }) => (
        <div className="text-sm text-muted-foreground">{row.original.teacher}</div>
      ),
    },
  ];

  const showInitialLoading =
    selectedClub === Club.SPARKS &&
    sparksLoading &&
    studentSummaries.size === 0 &&
    studentProgresses.size === 0

  return (
    <div className="space-y-6">
      {/* 클럽 선택 */}
      <div className="flex items-center gap-4">
        <label className="text-sm font-medium">클럽 선택:</label>
        <Select
          value={selectedClub}
          onValueChange={(value) => {
            setSearchParams(
              withHandbookQuery(searchParams, { program: value, date: selectedDate }),
              { replace: true },
            )
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="클럽을 선택하세요" />
          </SelectTrigger>
          <SelectContent>
            {CLUB_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
          <Input
            placeholder="학생 이름으로 검색"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10 w-full"
          />
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <SaturdayRecordLockNotice
        locked={!canEditTodayProgress || !canEditSelectedDate}
      />

      {/* 모바일: 선생님별 카드 형태 */}
      <div className="block md:hidden">
        {showInitialLoading ? (
          <div className="text-center py-8">
            <p>로딩 중...</p>
          </div>
        ) : studentsByTeacher.size === 0 ? (
          <div className="text-center py-8">
            <p className="text-muted-foreground">
              {searchTerm ? '검색 결과가 없습니다.' : `등록된 ${CLUB_OPTIONS.find(c => c.value === selectedClub)?.label} 학생이 없습니다.`}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {Array.from(studentsByTeacher.entries()).map(([teacherId, teacherStudents]) => {
              const teacher = teachers.find(t => t.uid === teacherId);
              const teacherName = teacherId === 'unassigned' ? '미배정' : teacher?.displayName || '알 수 없음';

              const filteredTeacherStudents = teacherStudents.filter(student =>
                student.name.toLowerCase().includes(searchTerm.toLowerCase())
              );

              if (filteredTeacherStudents.length === 0) return null;

              return (
                <div key={teacherId} className="space-y-3">
                  <h3 className={cn(groupHeadingClass, 'border-b pb-2 text-primary')}>
                    {teacherName} 선생님 ({filteredTeacherStudents.length}명)
                  </h3>
                  <div className="flex flex-col gap-3">
                    {filteredTeacherStudents.map((student) => {
                      const summary = studentSummaries.get(student.id);
                      return (
                        <Card
                          key={student.id}
                          className="cursor-pointer hover:shadow-md transition-shadow"
                          onClick={() => handleStudentClick(student.id)}
                        >
                          <CardContent className="p-4">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className={groupHeadingClass}>{student.name}</h4>
                              {selectedClub === Club.SPARKS && (
                                <Button
                                  aria-busy={(pendingCounts[student.id] || 0) > 0}
                                  disabled={!canEditTodayProgress}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleQuickCompleteClick(student);
                                  }}
                                  className={(pendingCounts[student.id] || 0) > 0 ? 'opacity-70' : undefined}
                                >
                                  <Play className="w-3 h-3 mr-1" />
                                  완료
                                </Button>
                              )}
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between items-center">
                                <p className="text-sm text-muted-foreground">
                                  {getProgressText(summary, student)}
                                </p>
                                <p className="text-sm font-medium text-primary">
                                  오늘: {getTodayCompletedCount(student.id)}개
                                </p>
                              </div>
                            </div>

                            {summary?.lastCompletedDate && (
                              <p className="text-xs text-muted-foreground mt-2">
                                마지막: {summary.lastCompletedDate.toLocaleDateString('ko-KR')}
                              </p>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 데스크톱: 테이블 */}
      <div className="hidden md:block">
        {showInitialLoading ? (
          <div className="text-center py-8">
            <p>로딩 중...</p>
          </div>
        ) : (
          <DataTable
            data={tableData}
            columns={columns}
            searchable={false}
            onRowClick={(row) => handleStudentClick(row.id)}
          />
        )}
      </div>

      {filteredStudents.length > 0 && (
        <div className="mt-4">
          <p className="text-sm text-muted-foreground">
            총 {filteredStudents.length}명의 학생
          </p>
        </div>
      )}

      {/* 모바일 출결 체크 FAB */}
      {isMobile && !attendanceDialogOpen && (
        <Button
          className="fixed bottom-4 right-4 h-14 w-14 rounded-full shadow-lg z-50 bg-primary hover:bg-primary/90"
          onClick={handleOpenAttendanceDialog}
          style={{ zIndex: 9999 }}
        >
          <Calendar className="h-6 w-6" />
        </Button>
      )}

      {/* 출결 체크 다이얼로그 */}
      <Dialog open={attendanceDialogOpen} onOpenChange={setAttendanceDialogOpen}>
        <DialogContent className="max-w-md max-h-[80vh] overflow-y-auto">
          <DialogHeader className="text-center pb-2">
            <DialogTitle className="text-xl font-bold">📅 출결 체크</DialogTitle>
            <DialogDescription className="text-base">
              {selectedDate} 출결 현황
            </DialogDescription>
          </DialogHeader>

          <SaturdayRecordLockNotice locked={!canEditSelectedDate} />

          {/* 날짜 선택 */}
          <div className="mb-4">
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setSearchParams(
                  withHandbookQuery(searchParams, {
                    program: selectedClub,
                    date: e.target.value,
                  }),
                  { replace: true },
                )
              }}
              className="w-full"
              style={{ colorScheme: 'light dark' }}
            />
          </div>

          {/* 학생 선택 리스트 - 선생님별 그룹화 */}
          <div className="max-h-60 overflow-y-auto space-y-4">
            {Array.from(studentsByTeacher.entries()).map(([teacherId, teacherStudents]) => {
              const teacher = teachers.find(t => t.uid === teacherId);
              const teacherName = teacherId === 'unassigned' ? '미배정' : teacher?.displayName || '알 수 없음';

              if (teacherStudents.length === 0) return null;

              return (
                <div key={teacherId} className="space-y-2">
                  <h4 className="text-sm font-semibold text-primary border-b pb-1">
                    {teacherName} 선생님 ({teacherStudents.length}명)
                  </h4>
                  <div className="space-y-1">
                    {teacherStudents.map((student) => (
                      <div
                        key={student.id}
                        onClick={() => handleStudentToggle(student.id)}
                        className={`flex items-center justify-between p-2 rounded-lg border text-sm ${canEditSelectedDate ? 'cursor-pointer' : 'cursor-default opacity-70'} ${selectedAttendances.has(student.id)
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-card border-border'
                          }`}
                      >
                        <span className="font-medium">
                          {student.name}
                        </span>
                        <CheckCircle
                          className={`h-4 w-4 ${selectedAttendances.has(student.id) ? 'text-primary-foreground' : 'text-muted-foreground'
                            }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-sm text-muted-foreground text-center mt-4 mb-6">
            출석한 학생을 선택해주세요
          </p>

          <div className="flex justify-center gap-3">
            <Button
              variant="outline"
              onClick={() => setAttendanceDialogOpen(false)}
              className="px-6 py-2"
            >
              취소
            </Button>
            <Button
              onClick={handleSaveAttendance}
              disabled={!canEditSelectedDate}
              className="px-6 py-2 shadow-md hover:shadow-lg transition-all"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              저장하기
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
