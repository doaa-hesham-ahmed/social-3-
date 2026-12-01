import { AbstractRepository } from "../../../lib/db/abstract.repository";
import { IFriendRequest } from "../interface/request.interface";
import { FriendRquest } from "../model/request.model";

export class FriendRequestRepository extends AbstractRepository<IFriendRequest> {
    constructor(){
        super(FriendRquest);
    }
}