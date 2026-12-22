import { NextRequest, NextResponse } from 'next/server';
import { AccountType, CategoryNature, CategoryType } from '@prisma/client';

import { prisma } from '@/lib/db/prisma';
import { hashPassword, validatePasswordStrength } from '@/lib/auth/password';
import { checkCsrf } from '@/lib/auth/csrf';
import { setAuthCookies } from '@/lib/auth/cookies';
import { createRefreshSession } from '@/lib/auth/refreshSession';
import { successResponse, errorResponse } from '@/lib/api/response';
import { handlePrismaError } from '@/lib/api/prisma-errors';
import { RegisterSchema } from '@/lib/validation/auth';
import defaultCategories from '@/data/default_categories.json';
import defaultAccounts from '@/data/default_accounts.json';
import { logError } from '@/lib/logger';

interface CategoryData {
  name: string;
  icon: string;
  color?: string;
  nature?: string;
}

interface ParentCategoryData {
  name: string;
  icon: string;
  color: string;
  nature: string;
  children: CategoryData[];
}

const normalizeCategoryNature = (nature?: string): CategoryNature => {
  switch (nature) {
    case 'NEED':
      return CategoryNature.NEED;
    case 'MUST':
      return CategoryNature.MUST;
    default:
      return CategoryNature.WANT;
  }
};

export async function POST(request: NextRequest): Promise<NextResponse> {
  let email = '';
  let username = '';
  let password = '';
  let full_name: string | null | undefined;

  try {
    // Shared CSRF gate (also enforced globally in proxy.ts).
    const csrf = checkCsrf(request);
    if (csrf) return csrf;

    // Parse and validate request body
    const body = await request.json();
    const validation = RegisterSchema.safeParse(body);

    if (!validation.success) {
      return errorResponse(
        'VALIDATION_ERROR',
        'Validation failed',
        400,
        validation.error.errors
      );
    }

    const {
      email: validationEmail,
      username: validationUsername,
      password: validationPassword,
      full_name: validationFullName,
    } = validation.data;

    email = validationEmail.toLowerCase();
    username = validationUsername.toLowerCase();
    password = validationPassword;
    full_name = validationFullName;

    // Validate password strength
    const passwordValidation = validatePasswordStrength(password);
    if (!passwordValidation.isValid) {
      return errorResponse(
        'WEAK_PASSWORD',
        'Password does not meet requirements',
        400,
        passwordValidation.errors
      );
    }

    // Check if user already exists
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: email },
          { username: username }
        ]
      }
    });

    if (existingUser) {
      const field = existingUser.email === email ? 'email' : 'username';
      return errorResponse(
        'USER_EXISTS',
        `User with this ${field} already exists`,
        409
      );
    }

    // Hash password
    const password_hash = await hashPassword(password);

    // Create the user, its default data AND the refresh session in one
    // transaction: a session failure or a failed commit rolls the user back, so
    // no account is left without a usable session and no session outlives a
    // registration that did not commit.
    const { user: result, tokens } = await prisma.$transaction(async (tx) => {
      // 1. Create user
      const user = await tx.user.create({
        data: {
          email: email,
          username: username,
          password_hash,
          full_name: full_name ?? null,
          email_verified: false,
          timezone: 'UTC',

        }
      });

      // 2. Create default income categories with hierarchy

      for (const incomeCategory of defaultCategories.income) {
        // Create parent income category
        const incomeParent = await tx.category.create({
          data: {
            user_id: user.id,
            name: incomeCategory.name,
            type: CategoryType.income,
            nature: normalizeCategoryNature(incomeCategory.nature || 'WANT'),
            icon: incomeCategory.icon,
            color: incomeCategory.color,
            is_active: true
          }
        });

        // Create child income categories
        if (incomeCategory.children) {
          for (const child of incomeCategory.children) {
            await tx.category.create({
              data: {
                user_id: user.id,
                parent_id: incomeParent.id,
                name: child.name,
                type: CategoryType.income,
                    nature: normalizeCategoryNature(child.nature || incomeCategory.nature || 'WANT'),
                icon: child.icon,
                color: incomeCategory.color, // Inherit parent color
                is_active: true
              }
            });
          }
        }
      }

      // 3. Create default expense categories with hierarchy
      for (const [parentName, parentData] of Object.entries(defaultCategories.expense)) {
        const data = parentData as ParentCategoryData;

        // Create parent category
        const parent = await tx.category.create({
          data: {
            user_id: user.id,
            name: parentName,
            type: CategoryType.expense,
            nature: normalizeCategoryNature(data.nature || 'WANT'),
            icon: data.icon,
            color: data.color,
            is_active: true
          }
        });

        // Create child categories
        if (data.children) {
          for (const child of data.children) {
            await tx.category.create({
              data: {
                user_id: user.id,
                parent_id: parent.id,
                name: child.name,
                type: CategoryType.expense,
                    nature: normalizeCategoryNature(child.nature || data.nature || 'WANT'),
                icon: child.icon,
                color: data.color, // Inherit parent color
                is_active: true
              }
            });
          }
        }
      }

      // 4. Create default 'both' type categories (appear in income and expense)
      if (defaultCategories.both) {
        for (const [parentName, parentData] of Object.entries(defaultCategories.both)) {
          const data = parentData as ParentCategoryData;

          // Create parent category
          const parent = await tx.category.create({
            data: {
              user_id: user.id,
              name: parentName,
              type: CategoryType.expense,
                nature: normalizeCategoryNature(data.nature || 'WANT'),
              icon: data.icon,
              color: data.color,
              is_active: true
            }
          });

          // Create child categories
          if (data.children) {
            for (const child of data.children) {
              await tx.category.create({
                data: {
                  user_id: user.id,
                  parent_id: parent.id,
                  name: child.name,
                  type: CategoryType.expense,
                        nature: normalizeCategoryNature(child.nature || data.nature || 'WANT'),
                  icon: child.icon,
                  color: data.color, // Inherit parent color
                  is_active: true
                }
              });
            }
          }
        }
      }

      // 5. Create default accounts
      for (const account of defaultAccounts) {
        await tx.account.create({
          data: {
            user_id: user.id,
            name: account.name,
            account_type: account.account_type as AccountType,
            icon: account.icon,
            color: account.color,

            initial_balance: account.initial_balance || 0,
            // current_balance removed - calculated on-demand
            is_active: account.is_active,
            is_included_in_total: account.is_included_in_total
          }
        });
      }

      // 6. Persist the refresh session with the same transaction client
      const tokens = await createRefreshSession({
        id: user.id,
        email: user.email,
        username: user.username,
        full_name: user.full_name,
        timezone: user.timezone,
        has_ai_access: user.has_ai_access,
      }, new Date(), tx);

      return { user, tokens };
    });

    const response = successResponse(
      {
        user: {
          id: result.id,
          email: result.email,
          username: result.username,
          full_name: result.full_name,
          created_at: result.created_at,
          timezone: result.timezone,
          has_ai_access: result.has_ai_access
        }
      },
      { message: 'Registration successful' },
      201
    );
    setAuthCookies(response, { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken });
    return response;

  } catch (error: unknown) {
    const prismaError = handlePrismaError(error, 'User', 'register');
    if (prismaError) return prismaError;

    logError('Unexpected registration error:', error);
    return errorResponse('INTERNAL_ERROR', 'Registration failed', 500);
  }
}
