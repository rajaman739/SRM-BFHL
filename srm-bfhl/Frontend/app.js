async function sendData() {
    const input = document.getElementById("inputData").value.split(",");
    const res = await fetch("http://localhost:3000/bfhl", {
        method:"POST",
        headers:{
            "Content-Type":"application/json"
        },
        body: JSON.stringify({ data: input })
    });

    const data = await res.json();
    document.getElementById("output").textContent =
        JSON.stringify(data,null,2);
}