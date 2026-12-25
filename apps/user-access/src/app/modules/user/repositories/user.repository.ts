import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { User, UserModel, UserModelName } from '@common/schemas/user.schema';
import { ObjectId } from 'mongodb';

@Injectable()
export class UserRepository {
  constructor(@InjectModel(UserModelName) private readonly userModel: UserModel) {}

  create(data: Partial<User>) {
    return this.userModel.create(data);
  }

  findAll() {
    return this.userModel.find().populate('roles').sort({ createdAt: -1 }).exec();
  }

  getById(id: string) {
    if (!ObjectId.isValid(id)) {
      return null;
    }

    return this.userModel.findById(id).populate('roles').exec();
  }

  getByUserId(userId: string) {
    return this.userModel.findOne({ userId }).populate('roles').exec();
  }

  getByEmail(email: string) {
    return this.userModel.findOne({ email }).exec();
  }

  async exists(email: string) {
    const result = await this.userModel.exists({ email }).exec();

    return !!result;
  }
}
