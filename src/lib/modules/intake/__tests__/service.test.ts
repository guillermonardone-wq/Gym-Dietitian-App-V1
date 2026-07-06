import { intakeService } from '../service';

// Mock the database
jest.mock('@/lib/db', () => ({
  prisma: {
    intakeRecord: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { prisma as db } from '@/lib/db';

describe('IntakeService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createIntakeRecord', () => {
    it('creates a new intake record with version 1', async () => {
      const mockRecord = {
        id: 'intake-1',
        user_id: 'user-1',
        version: 1,
        data: {},
        classification: null,
        macros: null,
        submitted_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.intakeRecord.create as jest.Mock).mockResolvedValue(mockRecord );

      const result = await intakeService.createIntakeRecord('user-1');

      expect(result.id).toBe('intake-1');
      expect(result.version).toBe(1);
      expect(result.data).toEqual({});
      expect(result.submittedAt).toBeNull();
    });
  });

  describe('updateIntakeData', () => {
    it('updates intake data and increments version', async () => {
      const originalRecord = {
        id: 'intake-1',
        user_id: 'user-1',
        version: 1,
        data: { personalInfo: { firstName: 'John' } },
        classification: null,
        macros: null,
        submitted_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const updatedRecord = {
        ...originalRecord,
        version: 2,
        data: {
          personalInfo: { firstName: 'John', lastName: 'Doe' },
        },
        updated_at: new Date(),
      };

      (db.intakeRecord.findUnique as jest.Mock).mockResolvedValue(originalRecord );
      (db.intakeRecord.update as jest.Mock).mockResolvedValue(updatedRecord );

      const result = await intakeService.updateIntakeData('intake-1', {
        personalInfo: { firstName: 'John', lastName: 'Doe' },
      });

      expect(result.version).toBe(2);
      expect(result.data.personalInfo?.lastName).toBe('Doe');
    });

    it('throws error when intake record not found', async () => {
      (db.intakeRecord.findUnique as jest.Mock).mockResolvedValue(null );

      await expect(
        intakeService.updateIntakeData('nonexistent', {
          personalInfo: { firstName: 'John' },
        })
      ).rejects.toThrow('Intake record not found');
    });

    it('throws error on validation failure', async () => {
      const mockRecord = {
        id: 'intake-1',
        user_id: 'user-1',
        version: 1,
        data: {},
        classification: null,
        macros: null,
        submitted_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.intakeRecord.findUnique as jest.Mock).mockResolvedValue(mockRecord );

      // Pass invalid data (weight should be number, not string)
      await expect(
        intakeService.updateIntakeData('intake-1', {
          personalInfo: { weight: 'invalid' as any },
        })
      ).rejects.toThrow('validation failed');
    });
  });

  describe('submitIntake', () => {
    it('submits intake and stores classification', async () => {
      const mockRecord = {
        id: 'intake-1',
        user_id: 'user-1',
        version: 1,
        data: {
          personalInfo: { firstName: 'John', lastName: 'Doe' },
          goals: { primaryGoal: 'Weight loss' },
        },
        classification: null,
        macros: null,
        submitted_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      const submittedRecord = {
        ...mockRecord,
        classification: 'STANDARD_BODY_RECOMP',
        macros: {
          dailyCalories: 2500,
          proteinG: 200,
          carbsG: 250,
          fatG: 83,
        },
        submitted_at: new Date(),
      };

      (db.intakeRecord.findUnique as jest.Mock).mockResolvedValue(mockRecord );
      (db.intakeRecord.update as jest.Mock).mockResolvedValue(submittedRecord );

      const result = await intakeService.submitIntake('intake-1');

      expect(result.intakeId).toBe('intake-1');
      expect(result.classification).toBe('STANDARD_BODY_RECOMP');
      expect(result.macros).toBeDefined();
    });

    it('throws error when intake record not found', async () => {
      (db.intakeRecord.findUnique as jest.Mock).mockResolvedValue(null );

      await expect(intakeService.submitIntake('nonexistent')).rejects.toThrow('Intake record not found');
    });
  });

  describe('getLatestIntake', () => {
    it('returns most recent intake record', async () => {
      const mockRecord = {
        id: 'intake-1',
        user_id: 'user-1',
        version: 2,
        data: { personalInfo: { firstName: 'John' } },
        classification: 'STANDARD_BODY_RECOMP',
        macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
        submitted_at: new Date(),
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.intakeRecord.findFirst as jest.Mock).mockResolvedValue(mockRecord );

      const result = await intakeService.getLatestIntake('user-1');

      expect(result).not.toBeNull();
      expect(result?.id).toBe('intake-1');
    });

    it('returns null when no intake found', async () => {
      (db.intakeRecord.findFirst as jest.Mock).mockResolvedValue(null );

      const result = await intakeService.getLatestIntake('user-no-intake');

      expect(result).toBeNull();
    });
  });

  describe('getIntakeById', () => {
    it('returns specific intake record', async () => {
      const mockRecord = {
        id: 'intake-1',
        user_id: 'user-1',
        version: 1,
        data: { personalInfo: { firstName: 'John' } },
        classification: null,
        macros: null,
        submitted_at: null,
        created_at: new Date(),
        updated_at: new Date(),
      };

      (db.intakeRecord.findUnique as jest.Mock).mockResolvedValue(mockRecord );

      const result = await intakeService.getIntakeById('intake-1');

      expect(result).not.toBeNull();
      expect(result?.id).toBe('intake-1');
    });

    it('returns null when intake not found', async () => {
      (db.intakeRecord.findUnique as jest.Mock).mockResolvedValue(null );

      const result = await intakeService.getIntakeById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('getIntakesByUser', () => {
    it('returns all intake records for a user', async () => {
      const mockRecords = [
        {
          id: 'intake-1',
          user_id: 'user-1',
          version: 2,
          data: { personalInfo: { firstName: 'John' } },
          classification: 'STANDARD_BODY_RECOMP',
          macros: { dailyCalories: 2500, proteinG: 200, carbsG: 250, fatG: 83 },
          submitted_at: new Date(),
          created_at: new Date('2024-01-01'),
          updated_at: new Date(),
        },
        {
          id: 'intake-2',
          user_id: 'user-1',
          version: 1,
          data: { personalInfo: { firstName: 'Jane' } },
          classification: null,
          macros: null,
          submitted_at: null,
          created_at: new Date('2024-01-02'),
          updated_at: new Date(),
        },
      ];

      (db.intakeRecord.findMany as jest.Mock).mockResolvedValue(mockRecords );

      const result = await intakeService.getIntakesByUser('user-1');

      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('intake-1');
      expect(result[1].id).toBe('intake-2');
    });
  });

  describe('validateSection', () => {
    it('validates personal info section', () => {
      const validData = {
        firstName: 'John',
        lastName: 'Doe',
        weight: 180,
      };

      const result = intakeService.validateSection('personal_info', validData);
      expect(result).toBe(true);
    });

    it('returns false for invalid data', () => {
      const invalidData = {
        weight: 'invalid',
      };

      const result = intakeService.validateSection('personal_info', invalidData);
      expect(result).toBe(false);
    });

    it('throws error for unknown section', () => {
      expect(() => intakeService.validateSection('unknown_section', {})).toThrow('Unknown intake section');
    });
  });
});
