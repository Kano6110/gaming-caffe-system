const API_BASE_URL = "http://localhost:5000";

const TempComputerID="";

export async function login(username,password) {
    try{
        const res=await fetch(`${API_BASE_URL}/auth/login`,{
            method:"POST",
            headers:{contentType:"application/json"},
            body:JSON.stringify({username,password,ComputerID:TempComputerID}),
        }); 
        const data=await res.json();
        if(!res.ok){
            const message=typeof data.error==="string"?data.error:"login failed-check your details try again";
            return {success:false,message};
        }
        return {success:true,user:data.user,accessToken:data.accessToken};     
    } 
    catch (error) {
        console.error("Login failed:", error);
        return{success:false,message:"login failed-check your details try again"};
    }
}

export async function logout(accessToken) {
    try {
        await fetch(`${API_BASE_URL}/auth/logout`, {
            method:"POST",
            headers:{
                "Content-Type":"application/json",
                "Authorization":`Bearer ${accessToken}`,
            },
            });
    }
    catch (error) {
        console.error("Logout failed:", error);
    }
} 