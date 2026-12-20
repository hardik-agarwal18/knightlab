import { randomBytes, createHash } from "crypto";
import express, { Router } from "express";
import { Types } from "mongoose";
import { StatusCodes } from "http-status-codes";
import { Chess } from "chess.js";
import z from "zod";

import ChessRoom, {
    ChessRoomRecord,
    ChessRoomSeat
} from "@/database/models/ChessRoom";

const router = Router();
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_ROOM_MOVES = 400;

router.use((req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    next();
});
router.use(express.json({ limit: "16kb" }));

function isVersionConflict(error: unknown) {
    return error instanceof Error && error.name === "VersionError";
}

const joinSchema = z.object({
    inviteCode: z.string().min(16).max(64),
    name: z.string().trim().min(1).max(24).optional()
});

const moveSchema = z.object({
    from: z.string().regex(/^[a-h][1-8]$/),
    to: z.string().regex(/^[a-h][1-8]$/),
    promotion: z.enum(["q", "r", "b", "n"]).optional()
}).strict();

const nameSchema = z.string().trim().min(1).max(24).optional();

type PublicMove = {
    from: string;
    to: string;
    san: string;
    color: ChessRoomSeat;
    createdAt: string;
};

function hashSecret(secret: string) {
    return createHash("sha256").update(secret).digest("hex");
}

function createSecret(bytes = 32) {
    return randomBytes(bytes).toString("base64url");
}

function seatForToken(room: ChessRoomRecord, token: string): ChessRoomSeat | null {
    const tokenHash = hashSecret(token);
    if (room.whiteTokenHash === tokenHash) return "w";
    if (room.blackTokenHash && room.blackTokenHash === tokenHash) return "b";
    return null;
}

function withSecrets(query: ReturnType<typeof ChessRoom.findById>) {
    return query.select("+inviteCodeHash +whiteTokenHash +blackTokenHash");
}

async function getRoom(roomId: string) {
    if (!Types.ObjectId.isValid(roomId)) return null;
    const room = await withSecrets(ChessRoom.findById(roomId));
    if (!room || room.expiresAt.getTime() <= Date.now()) return null;
    return room;
}

function publicRoom(room: ChessRoomRecord & { _id: Types.ObjectId }, seat: ChessRoomSeat) {
    const game = new Chess(room.fen);
    return {
        roomId: room._id.toString(),
        fen: room.fen,
        status: room.status,
        turn: game.turn(),
        seat,
        winner: room.winner,
        whiteName: room.whiteName,
        blackName: room.blackName,
        moves: room.moves.map((move): PublicMove => ({
            from: move.from,
            to: move.to,
            san: move.san,
            color: move.color,
            createdAt: new Date(move.createdAt).toISOString()
        })),
        expiresAt: room.expiresAt.toISOString()
    };
}

function tokenFromRequest(req: express.Request) {
    return req.header("x-chess-room-token") || "";
}

router.post("/rooms", async (req, res) => {
    const parsedName = nameSchema.safeParse(req.body?.name);
    const whiteName = parsedName.success && parsedName.data
        ? parsedName.data
        : "White";

    const token = createSecret();
    const inviteCode = createSecret(18);

    try {
        const room = await ChessRoom.create({
            inviteCodeHash: hashSecret(inviteCode),
            whiteTokenHash: hashSecret(token),
            blackTokenHash: null,
            whiteName,
            blackName: null,
            fen: START_FEN,
            moves: [],
            status: "waiting",
            winner: null,
            expiresAt: new Date(Date.now() + ROOM_TTL_MS)
        });

        return res.status(StatusCodes.CREATED).json({
            token,
            inviteCode,
            seat: "w",
            room: publicRoom(room as ChessRoomRecord & { _id: Types.ObjectId }, "w")
        });
    } catch {
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }
});

router.post("/rooms/:id/join", async (req, res) => {
    const parsed = joinSchema.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(StatusCodes.BAD_REQUEST);

    try {
        const room = await getRoom(req.params.id);
        if (!room) return res.sendStatus(StatusCodes.NOT_FOUND);

        if (room.inviteCodeHash !== hashSecret(parsed.data.inviteCode))
            return res.sendStatus(StatusCodes.FORBIDDEN);

        const currentToken = tokenFromRequest(req);
        const existingSeat = currentToken ? seatForToken(room, currentToken) : null;
        if (existingSeat) {
            return res.json({
                token: currentToken,
                seat: existingSeat,
                room: publicRoom(room, existingSeat)
            });
        }

        if (room.blackTokenHash || room.status !== "waiting")
            return res.sendStatus(StatusCodes.CONFLICT);

        const token = createSecret();
        room.blackTokenHash = hashSecret(token);
        room.blackName = parsed.data.name || "Black";
        room.status = "active";
        await room.save();

        return res.status(StatusCodes.CREATED).json({
            token,
            seat: "b",
            room: publicRoom(room, "b")
        });
    } catch (error) {
        if (isVersionConflict(error)) return res.sendStatus(StatusCodes.CONFLICT);
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }
});

router.get("/rooms/:id", async (req, res) => {
    try {
        const room = await getRoom(req.params.id);
        if (!room) return res.sendStatus(StatusCodes.NOT_FOUND);

        const token = tokenFromRequest(req);
        const seat = token ? seatForToken(room, token) : null;
        if (!seat) return res.sendStatus(StatusCodes.UNAUTHORIZED);

        return res.json(publicRoom(room, seat));
    } catch {
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }
});

router.post("/rooms/:id/moves", async (req, res) => {
    const parsed = moveSchema.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(StatusCodes.BAD_REQUEST);

    try {
        const room = await getRoom(req.params.id);
        if (!room) return res.sendStatus(StatusCodes.NOT_FOUND);

        const token = tokenFromRequest(req);
        const seat = token ? seatForToken(room, token) : null;
        if (!seat) return res.sendStatus(StatusCodes.UNAUTHORIZED);
        if (room.status !== "active") return res.sendStatus(StatusCodes.CONFLICT);
        if (room.moves.length >= MAX_ROOM_MOVES) return res.sendStatus(StatusCodes.CONFLICT);

        const game = new Chess(room.fen);
        if (game.turn() !== seat) return res.sendStatus(StatusCodes.CONFLICT);

        let move;
        try {
            move = game.move({
                from: parsed.data.from,
                to: parsed.data.to,
                promotion: parsed.data.promotion || "q"
            });
        } catch {
            return res.sendStatus(StatusCodes.BAD_REQUEST);
        }
        if (!move) return res.sendStatus(StatusCodes.BAD_REQUEST);

        room.fen = game.fen();
        room.moves.push({
            from: move.from,
            to: move.to,
            san: move.san,
            color: move.color,
            fen: game.fen(),
            createdAt: new Date()
        });

        if (game.isCheckmate()) {
            room.status = "finished";
            room.winner = seat;
        } else if (game.isDraw() || game.isGameOver() || room.moves.length >= MAX_ROOM_MOVES) {
            room.status = "finished";
            room.winner = "draw";
        }

        await room.save();
        return res.json(publicRoom(room, seat));
    } catch (error) {
        if (isVersionConflict(error)) return res.sendStatus(StatusCodes.CONFLICT);
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }
});

router.post("/rooms/:id/resign", async (req, res) => {
    try {
        const room = await getRoom(req.params.id);
        if (!room) return res.sendStatus(StatusCodes.NOT_FOUND);

        const token = tokenFromRequest(req);
        const seat = token ? seatForToken(room, token) : null;
        if (!seat) return res.sendStatus(StatusCodes.UNAUTHORIZED);
        if (room.status !== "active") return res.sendStatus(StatusCodes.CONFLICT);

        room.status = "finished";
        room.winner = seat === "w" ? "b" : "w";
        await room.save();

        return res.json(publicRoom(room, seat));
    } catch (error) {
        if (isVersionConflict(error)) return res.sendStatus(StatusCodes.CONFLICT);
        return res.sendStatus(StatusCodes.INTERNAL_SERVER_ERROR);
    }
});

export default router;
