import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { ResponseDto } from '@common/interfaces/gateway/response.interface';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import { Body, Controller, Inject, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  LoginRequestDto,
  LoginResponseDto,
  RefreshTokenRequestDto,
  RegisterRequestDto,
} from '@common/interfaces/gateway/authorizer';
import { LoginTcpRequest, LoginTcpResponse, RefreshTokenTcpRequest } from '@common/interfaces/tcp/authorizer';
import { CreateUserTcpRequest } from '@common/interfaces/tcp/user';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { ROLE_ID } from '@common/constants/enum/role.enum';
import { Authorization } from '@common/decorators/authorizer.decorator';
import { map } from 'rxjs';

@ApiTags('Authorizer')
@Controller('authorizer')
export class AuthorizerController {
  constructor(
    @Inject(TCP_SERVICES.AUTHORIZER_SERVICE) private readonly authorizerClient: TcpClient,
    @Inject(TCP_SERVICES.USER_ACCESS_SERVICE) private readonly userAccessClient: TcpClient,
  ) {}

  @Post('register')
  @ApiOkResponse({
    type: ResponseDto<string>,
  })
  @ApiOperation({
    summary: 'Register a new user account with default role',
  })
  @Authorization({ secured: false })
  register(@Body() body: RegisterRequestDto) {
    return this.userAccessClient
      .send<string, CreateUserTcpRequest>(TCP_REQUEST_MESSAGE.USER.CREATE, {
        ...body,
        roles: [ROLE_ID.ACCOUNTANT],
      })
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Post('login')
  @ApiOkResponse({
    type: ResponseDto<LoginResponseDto>,
  })
  @ApiOperation({
    summary: 'Login with username and password',
  })
  @Authorization({ secured: false })
  login(@Body() body: LoginRequestDto) {
    return this.authorizerClient
      .send<LoginTcpResponse, LoginTcpRequest>(TCP_REQUEST_MESSAGE.AUTHORIZER.LOGIN, body)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Post('refresh')
  @ApiOkResponse({
    type: ResponseDto<LoginResponseDto>,
  })
  @ApiOperation({
    summary: 'Refresh access token using refresh token',
  })
  @Authorization({ secured: false })
  refresh(@Body() body: RefreshTokenRequestDto) {
    return this.authorizerClient
      .send<LoginTcpResponse, RefreshTokenTcpRequest>(TCP_REQUEST_MESSAGE.AUTHORIZER.REFRESH_TOKEN, body)
      .pipe(map((data) => new ResponseDto(data)));
  }
}
