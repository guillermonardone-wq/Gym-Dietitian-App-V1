export type User = {
  id: string;
  email: string;
  name: string | null;
  role: 'ADMIN' | 'DIETITIAN' | 'CLIENT';
  createdAt: Date;
  updatedAt: Date;
};

export type Client = {
  id: string;
  userId: string;
  dietitianId: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth?: Date;
  weight?: number;
  height?: number;
  createdAt: Date;
  updatedAt: Date;
};

export type NutritionPlan = {
  id: string;
  clientId: string;
  dietitianId: string;
  name: string;
  description?: string;
  startDate: Date;
  endDate?: Date;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type Meal = {
  id: string;
  planId: string;
  name: string;
  description?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients?: string[];
  createdAt: Date;
  updatedAt: Date;
};

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
};

export type PaginatedResponse<T> = {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};
