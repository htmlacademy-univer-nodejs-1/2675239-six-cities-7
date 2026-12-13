import asyncHandler from 'express-async-handler';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { TYPES } from '../const/tokens.js';
import { ConfigService } from '../config/config.service.js';
import { LoginUserDto, RegisterUserDto, UserRdo } from '../dto/user.dto.js';
import { HttpError } from '../exception/http-error.js';
import { DocumentExistsMiddleware } from '../middleware/document-exists.middleware.js';
import { UploadFileMiddleware } from '../middleware/upload-file.middleware.js';
import { PrivateRouteMiddleware } from '../middleware/private-route.middleware.js';
import type { UserDocument } from '../models/user.model.js';
import { SessionService } from '../service/session.service.js';
import { UserService } from '../service/user.service.js';
import { ValidateDtoMiddleware } from '../middleware/validate-dto.middleware.js';
import type { MiddlewareInterface } from '../types/middleware.interface.js';
import { Controller } from './controller.js';
import { plainToInstance } from 'class-transformer';

const SESSION_COOKIE_NAME = 'session';
const SESSION_COOKIE_OPTIONS = { httpOnly: true, sameSite: 'lax' as const, path: '/' };

@injectable()
export class UsersController extends Controller {
  private readonly validateRegisterUser = new ValidateDtoMiddleware(RegisterUserDto);
  private readonly validateLoginUser = new ValidateDtoMiddleware(LoginUserDto);
  private readonly currentUserExistsMiddleware: MiddlewareInterface;
  private readonly privateRouteMiddleware: MiddlewareInterface;
  private readonly uploadAvatarMiddleware: MiddlewareInterface;

  constructor(
    @inject(TYPES.UserService) private readonly userService: UserService,
    @inject(TYPES.SessionService) private readonly sessionService: SessionService,
    @inject(TYPES.Config) configService: ConfigService,
  ) {
    super();
    this.privateRouteMiddleware = new PrivateRouteMiddleware(this.sessionService);
    this.currentUserExistsMiddleware = new DocumentExistsMiddleware(
      userService,
      (req) => this.sessionService.getUserId(req),
      'User',
      'user',
    );
    this.uploadAvatarMiddleware = new UploadFileMiddleware(configService.get('uploadDirectory'), 'avatar');
  }

  protected configureRouter(): void {
    this.postRoute('/users/register', this.create, [this.validateRegisterUser]);
    this.getRoute('/users/login', this.show, [
      this.privateRouteMiddleware,
      this.currentUserExistsMiddleware,
    ]);
    this.postRoute('/users/login', this.login, [this.validateLoginUser]);
    this.deleteRoute('/users/login', this.delete, [this.privateRouteMiddleware]);
    this.postRoute('/users/avatar', this.updateAvatar, [
      this.privateRouteMiddleware,
      this.uploadAvatarMiddleware,
      this.currentUserExistsMiddleware,
    ]);
  }

  private readonly create = asyncHandler(async (req, res) => {
    const dto = req.body as RegisterUserDto;
    let user: UserDocument;
    try {
      user = await this.userService.create(dto);
    } catch (error) {
      if (this.isDuplicateEmailError(error)) {
        throw new HttpError(StatusCodes.CONFLICT, 'Email is already registered');
      }
      throw error;
    }
    this.created(res, this.toUserRdo(user));
  });

  private readonly show = asyncHandler(async (_req, res) => {
    const user = res.locals.user as UserDocument;
    this.ok(res, this.toUserRdo(user));
  });

  private readonly login = asyncHandler(async (req, res) => {
    const dto = req.body as LoginUserDto;
    const user = await this.userService.verifyPassword(dto.email, dto.password);
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Invalid email or password');
    }
    const token = this.sessionService.create(user.id);
    res.cookie(SESSION_COOKIE_NAME, token, SESSION_COOKIE_OPTIONS);
    this.ok(res, this.toUserRdo(user));
  });

  private readonly delete = asyncHandler(async (req, res) => {
    this.sessionService.destroy(req);
    res.clearCookie(SESSION_COOKIE_NAME, SESSION_COOKIE_OPTIONS);
    this.noContent(res);
  });

  private readonly updateAvatar = asyncHandler(async (req, res) => {
    const user = res.locals.user as UserDocument;
    if (!req.file) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Avatar file is required');
    }

    const updatedUser = await this.userService.updateAvatar(user.id, `/${req.file.filename}`);
    if (!updatedUser) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'User not found');
    }
    this.ok(res, this.toUserRdo(updatedUser));
  });

  private toUserRdo(user: UserDocument): UserRdo {
    return plainToInstance(UserRdo, user.toObject(), { excludeExtraneousValues: true });
  }

  private isDuplicateEmailError(error: unknown): boolean {
    return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
  }
}
