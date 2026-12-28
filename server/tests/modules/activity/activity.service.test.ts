import { jest, describe, expect, it, beforeEach } from "@jest/globals";

const USER_ID = "65f123456789012345678901";
const rows = [{ _id: "activity1", text: "Created task" }];
const mockModel = {
    find: jest.fn<(...args: unknown[]) => unknown>(),
    countDocuments: jest.fn<(...args: unknown[]) => Promise<number>>(),
};
const mockShared = {
    getJson: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    setJson: jest.fn<(...args: unknown[]) => Promise<void>>(),
};
jest.unstable_mockModule("../../../src/modules/activity/activity.model.js", () => ({ Activity: mockModel }));
jest.unstable_mockModule("../../../src/shared/services/index.js", () => mockShared);
const service = await import("../../../src/modules/activity/activity.service.js");

function makeQuery() {
    const lean = jest.fn<() => Promise<unknown>>().mockResolvedValue(rows);
    const limit = jest.fn<(...args: unknown[]) => unknown>(() => ({ lean }));
    const skip = jest.fn<(...args: unknown[]) => unknown>(() => ({ limit }));
    const sort = jest.fn<(...args: unknown[]) => unknown>(() => ({ skip }));
    const populate = jest.fn<(...args: unknown[]) => unknown>(() => ({ sort }));
    const select = jest.fn<(...args: unknown[]) => unknown>(() => ({ populate }));
    return { select, populate, sort, skip, limit, lean };
}

beforeEach(() => {
    jest.clearAllMocks();
    mockShared.getJson.mockResolvedValue(null);
    mockShared.setJson.mockResolvedValue(undefined);
    mockModel.countDocuments.mockResolvedValue(12);
});

describe("Activity Service", () => {
    it("uses a projected, populated lean query with pagination and caches the default page", async () => {
        const query = makeQuery();
        mockModel.find.mockReturnValue(query);
        const result = await service.getActivities(USER_ID, { page: 1, limit: 100 });
        expect(mockModel.find).toHaveBeenCalledWith({ userId: expect.anything() });
        expect(query.select).toHaveBeenCalledWith("userId actorId type text createdAt");
        expect(query.populate).toHaveBeenCalledWith({ path: "actorId", select: "username" });
        expect(query.sort).toHaveBeenCalledWith({ createdAt: -1 });
        expect(query.skip).toHaveBeenCalledWith(0);
        expect(query.limit).toHaveBeenCalledWith(100);
        expect(query.lean).toHaveBeenCalled();
        expect(result.pagination).toEqual({ page: 1, limit: 100, count: 12, hasMore: false });
        expect(mockShared.setJson).toHaveBeenCalledWith(`activity:${USER_ID}`, result, 60);
    });

    it("serves a cached default feed", async () => {
        const cached = { activities: [], pagination: { page: 1, limit: 100, count: 0, hasMore: false } };
        mockShared.getJson.mockResolvedValueOnce(cached);
        await expect(service.getActivities(USER_ID, { page: 1, limit: 100 })).resolves.toBe(cached);
        expect(mockModel.find).not.toHaveBeenCalled();
    });
});
