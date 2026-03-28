import { prisma } from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/auth';
import { ValidationError, NotFoundError } from '@/lib/errors';
import { userSchema, loginSchema } from '@/lib/validation';

export async function createUser(data: {
  email: string;
  full_name: string;
  password: string;
  role?: 'ADMIN' | 'CLIENT';
}) {
  const validatedData = userSchema.parse(data);

  const existingUser = await prisma.user.findUnique({
    where: { email: validatedData.email },
  });

  if (existingUser) {
    throw new ValidationError('Email already in use');
  }

  const hashedPassword = await hashPassword(validatedData.password);

  return prisma.user.create({
    data: {
      email: validatedData.email,
      full_name: validatedData.full_name,
      password_hash: hashedPassword,
      role: validatedData.role || 'CLIENT',
    },
    select: {
      id: true,
      email: true,
      full_name: true,
      role: true,
      created_at: true,
    },
  });
}

export async function authenticateUser(data: {
  email: string;
  password: string;
}) {
  const validatedData = loginSchema.parse(data);

  const user = await prisma.user.findUnique({
    where: { email: validatedData.email },
  });

  if (!user) {
    throw new ValidationError('Invalid email or password');
  }

  const isValidPassword = await verifyPassword(
    validatedData.password,
    user.password_hash
  );

  if (!isValidPassword) {
    throw new ValidationError('Invalid email or password');
  }

  return {
    id: user.id,
    email: user.email,
    full_name: user.full_name,
    role: user.role,
  };
}

export async function getUserById(id: string) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      email: true,
      full_name: true,
      role: true,
      created_at: true,
      updated_at: true,
    },
  });

  if (!user) {
    throw new NotFoundError('User not found');
  }

  return user;
}

export async function getUserByEmail(email: string) {
  return prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      full_name: true,
      role: true,
      created_at: true,
    },
  });
}

export async function updateUser(id: string, data: Partial<{
  full_name: string;
  email: string;
}>) {
  return prisma.user.update({
    where: { id },
    data,
    select: {
      id: true,
      email: true,
      full_name: true,
      role: true,
      updated_at: true,
    },
  });
}

export async function deleteUser(id: string) {
  return prisma.user.delete({
    where: { id },
  });
}
