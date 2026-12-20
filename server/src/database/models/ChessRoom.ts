import { Schema, model } from "mongoose";

import Collection from "@/constants/Collection";

export type ChessRoomSeat = "w" | "b";
export type ChessRoomStatus = "waiting" | "active" | "finished";
export type ChessRoomWinner = ChessRoomSeat | "draw" | null;

export interface ChessRoomMove {
    from: string;
    to: string;
    san: string;
    color: ChessRoomSeat;
    fen: string;
    createdAt: Date;
}

export interface ChessRoomRecord {
    inviteCodeHash: string;
    whiteTokenHash: string;
    blackTokenHash: string | null;
    whiteName: string;
    blackName: string | null;
    fen: string;
    moves: ChessRoomMove[];
    status: ChessRoomStatus;
    winner: ChessRoomWinner;
    expiresAt: Date;
}

const moveSchema = new Schema<ChessRoomMove>(
    {
        from: { type: String, required: true },
        to: { type: String, required: true },
        san: { type: String, required: true },
        color: { type: String, enum: ["w", "b"], required: true },
        fen: { type: String, required: true },
        createdAt: { type: Date, required: true },
    },
    { _id: false },
);

const chessRoomSchema = new Schema<ChessRoomRecord>(
    {
        inviteCodeHash: { type: String, required: true, select: false },
        whiteTokenHash: { type: String, required: true, select: false },
        blackTokenHash: { type: String, default: null, select: false },
        whiteName: { type: String, required: true, maxlength: 24 },
        blackName: { type: String, default: null, maxlength: 24 },
        fen: { type: String, required: true },
        moves: { type: [moveSchema], default: [] },
        status: { type: String, enum: ["waiting", "active", "finished"], default: "waiting" },
        winner: { type: String, enum: ["w", "b", "draw", null], default: null },
        expiresAt: { type: Date, required: true, index: { expires: 0 } },
    },
    { timestamps: true, optimisticConcurrency: true },
);

const ChessRoom = model<ChessRoomRecord>("chessRoom", chessRoomSchema, Collection.CHESS_ROOMS);

export default ChessRoom;
