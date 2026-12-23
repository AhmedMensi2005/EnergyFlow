import api from "./api"

export const getDevices = async ({search = "",ordering = "",status = "",} = {}) => {
    const response = await api.get("devices/", {
        params: {
            search,
            ordering,
            status,
        },
    });
    return response.data;
};

// GET one room
export const getDevice = async (id) => {
    const response = await api.get(`devices/${id}/`);
    return response.data;
};

export const updateDevice = async (id, device) => {
    const response = await api.put(`devices/${id}/`, device);
    return response.data;
};

export async function getOnDevices() {
    const response = await api.get(`devices/on/`);
    return response.data;
}