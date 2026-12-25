import { TCP_SERVICES } from '@common/configuration/tcp.config';
import { ResponseDto } from '@common/interfaces/gateway/response.interface';
import { TcpClient } from '@common/interfaces/tcp/common/tcp-client.interface';
import { Body, Controller, Get, Inject, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateUserRequestDto, UserResponseDto } from '@common/interfaces/gateway/user';
import { CreateUserTcpRequest, UserTcpResponse } from '@common/interfaces/tcp/user';
import { TCP_REQUEST_MESSAGE } from '@common/constants/enum/tcp-request-message.enum';
import { map } from 'rxjs';
import { Authorization } from '@common/decorators/authorizer.decorator';
import { Permissions } from '@common/decorators/permission.decorator';
import { PERMISSION } from '@common/constants/enum/role.enum';
import { UserData } from '@common/decorators/userData.decorator';
import { AuthorizedMetadata } from '@common/interfaces/tcp/authorizer';

@ApiTags('User')
@ApiBearerAuth()
@Controller('user')
export class UserController {
  constructor(@Inject(TCP_SERVICES.USER_ACCESS_SERVICE) private readonly userAccessClient: TcpClient) {}

  @Post()
  @ApiOkResponse({
    type: ResponseDto<string>,
  })
  @ApiOperation({
    summary: 'Create a new user (Admin only)',
  })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.USER_CREATE])
  create(@Body() body: CreateUserRequestDto) {
    return this.userAccessClient
      .send<string, CreateUserTcpRequest>(TCP_REQUEST_MESSAGE.USER.CREATE, body)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get('me')
  @ApiOkResponse({
    type: ResponseDto<UserResponseDto>,
  })
  @ApiOperation({
    summary: 'Get current authenticated user profile and permissions',
  })
  @Authorization({ secured: true })
  getMe(@UserData() userData: AuthorizedMetadata) {
    return new ResponseDto({
      data: {
        id: userData.userId,
        ...userData.user,
        permissions: userData.permissions || [],
      },
    });
  }

  @Get()
  @ApiOkResponse({
    type: ResponseDto<UserResponseDto[]>,
  })
  @ApiOperation({
    summary: 'Get list of users',
  })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.USER_GET_ALL])
  getAll() {
    return this.userAccessClient
      .send<UserTcpResponse[]>(TCP_REQUEST_MESSAGE.USER.GET_ALL)
      .pipe(map((data) => new ResponseDto(data)));
  }

  @Get(':id')
  @ApiOkResponse({
    type: ResponseDto<UserResponseDto>,
  })
  @ApiOperation({
    summary: 'Get user by id',
  })
  @Authorization({ secured: true })
  @Permissions([PERMISSION.USER_GET_BY_ID])
  getById(@Param('id') id: string) {
    return this.userAccessClient
      .send<UserTcpResponse, string>(TCP_REQUEST_MESSAGE.USER.GET_BY_ID, id)
      .pipe(map((data) => new ResponseDto(data)));
  }
}
